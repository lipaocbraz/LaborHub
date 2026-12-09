"""RAIS — Relacao Anual de Informacoes Sociais.

A RAIS responde uma pergunta que o CAGED nao responde: **quanto ganha quem JA
esta na carreira**, e nao so quem acabou de ser contratado. E dela que saem as
faixas Junior / Pleno / Senior, que nao existem prontas em fonte nenhuma.

DIFERENCAS DO CAGED, todas armadilhas:

| | CAGED | RAIS |
|---|---|---|
| encoding | UTF-8 | **latin-1** |
| separador | `;` | **`,`** |
| aspas | nao usa | **usa `"`** |
| periodicidade | mensal | anual |
| tamanho | 4,3 M linhas | **16,6 M linhas, 4,2 GB** |
| extensao | `.txt` | **`.COMT`** |

Por causa do tamanho, aqui NAO se usa pandas: 4,2 GB nao cabem na memoria de
um notebook. DuckDB le direto do CSV em disco e devolve so o agregado.
Medido: 16,6 milhoes de linhas em 16 segundos.
"""
from __future__ import annotations

import logging
from pathlib import Path

from .. import config

log = logging.getLogger(__name__)

# NOSONAR S5332 — ver a justificativa completa em config.FTP_CAGED.
FTP_RAIS = "ftp://ftp.mtps.gov.br/pdet/microdados/RAIS"

# As cinco regioes, mais "NI" (nao identificado) e os estabelecimentos.
# Nordeste e o que interessa ao produto hoje; os outros ficam documentados.
ARQUIVOS = {
    "nordeste": "RAIS_VINC_PUB_NORDESTE.7z",
    "sudeste_mg_es_rj": "RAIS_VINC_PUB_MG_ES_RJ.7z",
    "sp": "RAIS_VINC_PUB_SP.7z",
    "sul": "RAIS_VINC_PUB_SUL.7z",
    "norte": "RAIS_VINC_PUB_NORTE.7z",
    "centro_oeste": "RAIS_VINC_PUB_CENTRO_OESTE.7z",
    "estabelecimentos": "RAIS_ESTAB_PUB.7z",
}

# ---------------------------------------------------------------------------
# A convencao de niveis
# ---------------------------------------------------------------------------
# ATENCAO: estes cortes sao DECISAO NOSSA, nao do governo. Nenhuma fonte
# publica diz quem e junior e quem e pleno. O que a RAIS tem e tempo de
# emprego em meses, e nos traduzimos isso em nivel.
#
# Os cortes seguem a convencao de mercado (junior ate 2 anos, pleno de 2 a 5,
# senior acima de 5) e sao sustentados pelo dado. Analista de Desenvolvimento
# de Sistemas em Recife, medido:
#
#     ate 1 ano    R$ 1.993      2 a 4 anos   R$ 2.440
#     1 a 2 anos   R$ 2.043      4 a 8 anos   R$ 2.697
#                                8+ anos      R$ 6.607
#
# A progressao e monotonica, o que da confianca no recorte.
#
# ISSO PRECISA APARECER NA TELA. O produto promete honestidade e este e o
# numero mais "construido" de todos.
NIVEIS = (
    ("junior", 0, 24),
    ("pleno", 24, 60),
    ("senior", 60, None),
)

# ESTAGIARIO NAO TEM FONTE.
# Estagiario nao tem vinculo empregaticio (Lei 11.788/2008), entao o
# empregador nao declara na RAIS e ele nao aparece no CAGED como admissao
# comum. A tela de Salarios mostra "Estagiario R$ 1.200 a 2.000" e esse
# numero NAO sai de fonte publica nenhuma.
#
# O mais proximo que existe e o menor aprendiz (Tipo Vinculo 55 na RAIS,
# mediana R$ 758 no Nordeste), mas aprendiz e outra coisa: tem vinculo CLT,
# idade limitada e salario proporcional. Chamar de estagiario seria errado.
#
# Ver a issue de "sem fonte" no backlog.
ESTAGIARIO_SEM_FONTE = True

# Filtros aplicados, cada um com motivo:
#   rem > 0          remuneracao zero e registro sem informacao
#   vinculo = '10'   CLT urbano. Fora: aprendiz (55), temporario, estatutario
#   ativo = '1'      estava empregado em 31/12, evita vinculo encerrado
FILTRO_PADRAO = "rem > 0 AND vinculo = '10' AND ativo = '1'"

COLUNAS = {
    "cbo": '"CBO 2002 Ocupação - Código"',
    "mun": '"Município - Código"',
    "meses": '"Tempo Emprego"',
    "rem": '"Vl Rem Média Nom"',
    "escol": '"Escolaridade Após 2005 - Código"',
    "vinculo": '"Tipo Vínculo - Código"',
    "ativo": '"Ind Vínculo Ativo 31/12 - Código"',
}


def url(regiao: str, ano: int = 2025) -> str:
    """URL do .7z de uma regiao."""
    if regiao not in ARQUIVOS:
        raise ValueError(f"regiao {regiao!r}; use uma de {sorted(ARQUIVOS)}")
    return f"{FTP_RAIS}/{ano}/{ARQUIVOS[regiao]}"


def baixar(regiao: str = "nordeste", ano: int = 2025) -> Path:
    """Baixa o .7z de uma regiao, em faixas de bytes.

    610 MB. Tem de ser em faixas: o FTP corta transferencia grande e o curl
    nao acusa. Ver fontes.caged.baixar_em_faixas.
    """
    from .caged import baixar_em_faixas

    destino = config.CACHE / ARQUIVOS[regiao]
    return baixar_em_faixas(url(regiao, ano), destino)


def descompactar(arquivo: Path) -> Path:
    """Extrai o .COMT de dentro do .7z. 610 MB viram 4,2 GB."""
    import py7zr

    esperado = arquivo.with_suffix(".COMT")
    if esperado.exists() and esperado.stat().st_size > 0:
        log.info("cache: %s", esperado.name)
        return esperado

    log.info("descompactando %s (vira ~4,2 GB)", arquivo.name)
    with py7zr.SevenZipFile(arquivo, "r") as z:
        z.extractall(path=arquivo.parent)
    return esperado


def _view(con, caminho: Path) -> None:
    """Cria a view `rais` sobre o CSV, com os nomes de coluna normalizados."""
    campos = ",\n           ".join(
        f"TRY_CAST({orig} AS DOUBLE) AS {novo}"
        if novo in ("meses", "rem")
        else f"{orig}::VARCHAR AS {novo}"
        for novo, orig in COLUNAS.items()
    )
    con.execute(
        f"""
        CREATE OR REPLACE VIEW rais AS
        SELECT {campos}
          FROM read_csv('{caminho}',
               delim=',', quote='"', header=true, encoding='latin-1',
               sample_size=200000, ignore_errors=true)
        """
    )


def faixas_por_nivel(caminho: Path, ano: int = 2025, amostra_minima: int = 10):
    """Calcula a faixa salarial por municipio x ocupacao x nivel.

    Devolve um DataFrame pronto para a tabela fato_faixa_nivel.

    O corte de nivel sai de NIVEIS e e convencao nossa. A amostra minima
    existe porque com pouca gente o percentil vira ruido.
    """
    import duckdb

    con = duckdb.connect()
    con.execute("SET enable_progress_bar=false")
    _view(con, caminho)

    casos = []
    for nome, de, ate in NIVEIS:
        cond = f"meses >= {de}" + (f" AND meses < {ate}" if ate else "")
        casos.append(f"WHEN {cond} THEN '{nome}'")
    nivel = "CASE " + " ".join(casos) + " END"

    df = con.execute(
        f"""
        SELECT {ano} AS ano,
               mun                               AS cod_caged,
               TRY_CAST(cbo AS BIGINT)           AS cod_cbo,
               {nivel}                           AS nivel,
               round(quantile_cont(rem, 0.10), 2) AS salario_min,
               round(median(rem), 2)              AS salario_mediano,
               round(quantile_cont(rem, 0.90), 2) AS salario_max,
               count(*)                           AS amostra
          FROM rais
         WHERE {FILTRO_PADRAO}
           AND meses IS NOT NULL
           AND TRY_CAST(cbo AS BIGINT) IS NOT NULL
         GROUP BY 1, 2, 3, 4
        HAVING count(*) >= {amostra_minima}
           AND {nivel} IS NOT NULL
        """
    ).df()

    df["cod_caged"] = df["cod_caged"].astype("int64")
    log.info("fato_faixa_nivel: %d linhas (amostra >= %d)", len(df), amostra_minima)
    return df
