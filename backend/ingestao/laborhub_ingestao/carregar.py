"""Carga das tabelas no Postgres.

A carga e IDEMPOTENTE: rodar duas vezes a mesma competencia nao duplica nada
e nao da erro. Isso importa porque a ingestao vai rodar em cron e pode ser
disparada de novo depois de uma falha no meio.

A tecnica e a mesma em todas as tabelas: cria uma tabela temporaria, copia o
DataFrame para ela e depois faz um INSERT ... ON CONFLICT DO UPDATE. E mais
rapido que linha por linha e nao precisa de extensao nenhuma no banco.
"""
from __future__ import annotations

import csv
import io
import logging
from contextlib import contextmanager

import pandas as pd

from . import config

log = logging.getLogger(__name__)


@contextmanager
def conectar(url: str | None = None):
    """Conexao com o Postgres. Fecha sozinha no fim do bloco."""
    import psycopg

    url = url or config.DATABASE_URL
    with psycopg.connect(url) as conn:
        yield conn


def _copiar_para_temp(cur, df: pd.DataFrame, tabela_modelo: str, temp: str) -> int:
    """Cria uma temp com a mesma estrutura da tabela destino e copia o df.

    Os identificadores vao por psycopg.sql.Identifier, nao por f-string.
    Nome de tabela e de coluna nao podem ser parametro ($1) em SQL, entao a
    unica forma correta de montar e a composicao da propria biblioteca: ela
    escapa o identificador e fecha a porta para injecao.
    """
    from psycopg import sql

    colunas = list(df.columns)
    lista = sql.SQL(", ").join(sql.Identifier(c) for c in colunas)
    ident_temp = sql.Identifier(temp)

    cur.execute(sql.SQL("DROP TABLE IF EXISTS {}").format(ident_temp))
    cur.execute(
        sql.SQL("CREATE TEMP TABLE {} AS SELECT {} FROM {} WITH NO DATA").format(
            ident_temp, lista, sql.Identifier(tabela_modelo)
        )
    )

    buf = io.StringIO()
    df.to_csv(buf, index=False, header=False, quoting=csv.QUOTE_MINIMAL,
              na_rep="")
    buf.seek(0)

    with cur.copy(
        sql.SQL("COPY {} ({}) FROM STDIN WITH (FORMAT csv, NULL '')").format(
            ident_temp, lista
        )
    ) as cp:
        cp.write(buf.read())

    return len(df)


def _upsert(cur, df, tabela, chave, temp=None) -> int:
    """INSERT ... ON CONFLICT DO UPDATE a partir de uma temp.

    Como em _copiar_para_temp, os identificadores vao por composicao do
    psycopg, nunca por f-string.
    """
    from psycopg import sql

    if df.empty:
        return 0

    temp = temp or f"tmp_{tabela}"
    _copiar_para_temp(cur, df, tabela, temp)

    colunas = list(df.columns)
    lista = sql.SQL(", ").join(sql.Identifier(c) for c in colunas)
    conflito = sql.SQL(", ").join(sql.Identifier(c) for c in chave)
    atualizaveis = [c for c in colunas if c not in chave]

    base = sql.SQL("INSERT INTO {} ({}) SELECT {} FROM {}").format(
        sql.Identifier(tabela), lista, lista, sql.Identifier(temp)
    )

    if atualizaveis:
        atribuicoes = sql.SQL(", ").join(
            sql.SQL("{0} = EXCLUDED.{0}").format(sql.Identifier(c))
            for c in atualizaveis
        )
        final = base + sql.SQL(" ON CONFLICT ({}) DO UPDATE SET {}").format(
            conflito, atribuicoes
        )
    else:
        final = base + sql.SQL(" ON CONFLICT ({}) DO NOTHING").format(conflito)

    cur.execute(final)
    return cur.rowcount


def carregar_municipios(conn, df: pd.DataFrame) -> int:
    """dim_municipio. Vem da API do IBGE, com os dois codigos.

    microrregiao e mesorregiao alimentam o GET /regioes da API (issue #18),
    que sobe de nivel quando a amostra do municipio e pequena.
    """
    cols = ["cod_ibge", "cod_caged", "nome", "uf", "regiao",
            "microrregiao", "mesorregiao"]
    with conn.cursor() as cur:
        n = _upsert(cur, df[cols].dropna(subset=["uf"]), "dim_municipio",
                    ["cod_ibge"])
    log.info("dim_municipio: %d linhas", n)
    return n


def carregar_ocupacoes(conn, df: pd.DataFrame) -> int:
    """dim_ocupacao. Vem do xlsx de layout do CAGED."""
    cols = ["cod_cbo", "nome", "desativada", "familia"]
    with conn.cursor() as cur:
        n = _upsert(cur, df[cols], "dim_ocupacao", ["cod_cbo"])
    log.info("dim_ocupacao: %d linhas", n)
    return n


def carregar_setores(conn, secoes: pd.DataFrame, setor_produto: dict) -> int:
    """dim_setor. O mapeamento para os 4 setores do produto e decisao nossa."""
    df = secoes.rename(columns={"codigo": "cod_secao", "descricao": "nome"})
    df = df[df.cod_secao.str.len() == 1].copy()
    df["setor_produto"] = df.cod_secao.map(setor_produto)
    with conn.cursor() as cur:
        n = _upsert(cur, df[["cod_secao", "nome", "setor_produto"]],
                    "dim_setor", ["cod_secao"])
    log.info("dim_setor: %d linhas", n)
    return n


def carregar_mercado(conn, agg: pd.DataFrame, municipios: pd.DataFrame) -> int:
    """fato_mercado_mensal, o agregado do CAGED.

    Traduz cod_caged (6 digitos) para cod_ibge (7), que e a chave do schema.
    Linhas cujo municipio nao esta em dim_municipio sao DESCARTADAS, porque a
    chave estrangeira recusaria. Isso e contado e reportado, nunca silencioso.
    """
    if agg.empty:
        return 0

    antes = len(agg)
    df = agg.merge(
        municipios[["cod_caged", "cod_ibge"]], on="cod_caged", how="inner"
    )
    perdidas = antes - len(df)
    if perdidas:
        log.warning("%d linhas descartadas: municipio fora do dim_municipio",
                    perdidas)

    # Ocupacoes que nao estao no dicionario tambem seriam recusadas pela FK.
    with conn.cursor() as cur:
        cur.execute("SELECT cod_cbo FROM dim_ocupacao")
        conhecidas = {r[0] for r in cur.fetchall()}

    antes = len(df)
    df = df[df.cod_cbo.isin(conhecidas)]
    if antes - len(df):
        log.warning("%d linhas descartadas: CBO fora do dim_ocupacao",
                    antes - len(df))

    # cod_secao vazio viraria string vazia no COPY e quebraria o CHAR(1).
    df = df.copy()
    df["cod_secao"] = df["cod_secao"].where(df["cod_secao"].notna(), None)

    cols = ["competencia", "cod_ibge", "cod_cbo", "cod_secao", "admissoes",
            "desligamentos", "saldo", "salario_mediano", "salario_p25",
            "salario_p75", "amostra"]
    with conn.cursor() as cur:
        n = _upsert(cur, df[cols], "fato_mercado_mensal",
                    ["competencia", "cod_ibge", "cod_cbo"])
    log.info("fato_mercado_mensal: %d linhas", n)
    return n


def registrar(conn, fonte: str, competencia: str, **campos) -> None:
    """Grava em ingestao_log. Alimenta a tela de Metodologia."""
    from psycopg import sql

    campos.setdefault("concluido_em", None)
    chaves = ["fonte", "competencia", *campos]
    valores = [fonte, competencia, *campos.values()]

    lista = sql.SQL(", ").join(sql.Identifier(c) for c in chaves)
    marcas = sql.SQL(", ").join(sql.Placeholder() * len(valores))
    atualiza = sql.SQL(", ").join(
        sql.SQL("{0} = EXCLUDED.{0}").format(sql.Identifier(c)) for c in campos
    )

    with conn.cursor() as cur:
        cur.execute(
            sql.SQL(
                "INSERT INTO ingestao_log ({}) VALUES ({}) "
                "ON CONFLICT (fonte, competencia) DO UPDATE SET {}"
            ).format(lista, marcas, atualiza),
            valores,
        )

def carregar_faixas(conn, df, municipios) -> int:
    """fato_faixa_nivel, as faixas Junior/Pleno/Senior vindas da RAIS.

    Traduz cod_caged (6 digitos) para cod_ibge (7), como em carregar_mercado.
    """
    if df.empty:
        return 0

    antes = len(df)
    d = df.merge(municipios[["cod_caged", "cod_ibge"]], on="cod_caged", how="inner")
    if antes - len(d):
        log.warning("%d faixas descartadas: municipio fora do dim_municipio",
                    antes - len(d))

    with conn.cursor() as cur:
        cur.execute("SELECT cod_cbo FROM dim_ocupacao")
        conhecidas = {r[0] for r in cur.fetchall()}

    antes = len(d)
    d = d[d.cod_cbo.isin(conhecidas)]
    if antes - len(d):
        log.warning("%d faixas descartadas: CBO fora do dim_ocupacao",
                    antes - len(d))

    cols = ["ano", "cod_ibge", "cod_cbo", "nivel", "salario_min",
            "salario_mediano", "salario_max", "amostra"]
    with conn.cursor() as cur:
        n = _upsert(cur, d[cols], "fato_faixa_nivel",
                    ["ano", "cod_ibge", "cod_cbo", "nivel"])
    log.info("fato_faixa_nivel: %d linhas", n)
    return n


def carregar_apelidos(conn, df) -> int:
    """ocupacao_apelido. Ver dicionarios.apelidos e sql/003.

    Grava tambem a coluna normalizada sem acento, para a API buscar sem
    depender da extensao unaccent do Postgres.
    """
    import unicodedata

    def sem_acento(s: str) -> str:
        return "".join(
            c for c in unicodedata.normalize("NFKD", str(s))
            if not unicodedata.combining(c)
        ).lower().strip()

    d = df[["apelido", "cod_cbo", "exato"]].copy()
    d["apelido_busca"] = d["apelido"].map(sem_acento)

    with conn.cursor() as cur:
        n = _upsert(cur, d, "ocupacao_apelido", ["apelido", "cod_cbo"])
    log.info("ocupacao_apelido: %d linhas", n)
    return n
