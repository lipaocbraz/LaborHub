"""Extrai os dicionarios de codigo do xlsx de layout do CAGED.

Um unico arquivo de 288 KB no FTP traduz tudo: 2.778 ocupacoes, 5.659
municipios, 1.357 atividades economicas e mais uns 15 dicionarios pequenos.

Rodar uma vez e commitar os CSVs. Sao arquivos pequenos e versionados eles
param de depender do FTP estar de pe em tempo de execucao.
"""
from __future__ import annotations

import logging
import unicodedata

import pandas as pd

from . import config

log = logging.getLogger(__name__)

# aba do xlsx -> nome do CSV. So as que o produto usa.
ABAS = {
    "município": "municipio",
    "cbo2002ocupação": "ocupacao",
    "seção": "secao_cnae",
    "subclasse": "subclasse_cnae",
    "graudeinstrução": "grau_instrucao",
    "uf": "uf",
    "região": "regiao",
    "categoria": "categoria",
    "tipomovimentação": "tipo_movimentacao",
}

# Os 4 setores que o README do projeto cita, mapeados para secao CNAE.
# Decisao de produto, nao do governo: precisa ser revisada com o time.
SETOR_PRODUTO = {
    "J": "TI",          # Informacao e comunicacao
    "A": "Agro",        # Agricultura, pecuaria, producao florestal
    "D": "Energia",     # Eletricidade e gas
    "B": "Energia",     # Industrias extrativas
    "C": "Industria",   # Industrias de transformacao
}


def _sem_acento(s: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)
    )


def extrair(xlsx=None, destino=None) -> dict[str, pd.DataFrame]:
    """Le o xlsx e grava um CSV por dicionario. Devolve os DataFrames."""
    xlsx = xlsx or (config.CACHE / "layout_caged.xlsx")
    destino = destino or config.DICIONARIOS
    destino.mkdir(parents=True, exist_ok=True)

    tabelas: dict[str, pd.DataFrame] = {}
    for aba, nome in ABAS.items():
        df = pd.read_excel(xlsx, sheet_name=aba, dtype=str)
        df.columns = ["codigo", "descricao"][: len(df.columns)]
        df = df.dropna(subset=["codigo"])
        df["descricao"] = df["descricao"].str.strip()

        saida = destino / f"{nome}.csv"
        df.to_csv(saida, index=False, encoding="utf-8")
        tabelas[nome] = df
        log.info("%s: %d linhas -> %s", aba, len(df), saida.name)

    return tabelas


def ocupacoes(destino=None) -> pd.DataFrame:
    """Tabela dim_ocupacao: codigo CBO, nome, flag de desativada, familia."""
    destino = destino or config.DICIONARIOS
    df = pd.read_csv(destino / "ocupacao.csv", dtype={"codigo": str})

    df = df.rename(columns={"codigo": "cod_cbo", "descricao": "nome"})
    df["cod_cbo"] = pd.to_numeric(df["cod_cbo"], errors="coerce")
    df = df.dropna(subset=["cod_cbo"])
    df["cod_cbo"] = df["cod_cbo"].astype("int64")

    # CBOs desativados continuam aparecendo nos microdados. Exemplo real:
    # "Faxineiro (Desativado em 2010)", 2.092 registros em Recife em 09/2026.
    # Mostrar isso ao usuario fica ruim. Ver issue #14.
    df["desativada"] = df["nome"].str.contains(
        r"\(Desativad", case=False, regex=True, na=False
    )

    # Os 4 primeiros digitos do CBO sao a familia ocupacional, que serve de
    # agrupador quando a ocupacao especifica tem amostra pequena.
    df["familia"] = (df["cod_cbo"] // 100).astype("int64")

    return df[["cod_cbo", "nome", "desativada", "familia"]]


def municipios(destino=None) -> pd.DataFrame:
    """Tabela dim_municipio, com os DOIS codigos.

    O CSV do CAGED traz o codigo de 6 digitos e o nome no formato
    "UF-Nome Da Cidade". O codigo IBGE de 7 digitos nao esta aqui: vem da
    API do IBGE. Ver `ibge.py`.
    """
    destino = destino or config.DICIONARIOS
    df = pd.read_csv(destino / "municipio.csv", dtype={"codigo": str})
    df = df.rename(columns={"codigo": "cod_caged"})

    df["cod_caged"] = pd.to_numeric(df["cod_caged"], errors="coerce")
    df = df.dropna(subset=["cod_caged"])
    df["cod_caged"] = df["cod_caged"].astype("int64")

    partes = df["descricao"].str.split("-", n=1, expand=True)
    df["uf"] = partes[0].str.strip()
    df["nome"] = partes[1].str.strip() if partes.shape[1] > 1 else df["descricao"]

    return df[["cod_caged", "nome", "uf"]]


# ---------------------------------------------------------------------------
# Apelidos: o nome que a pessoa usa -> o codigo que o governo usa
# ---------------------------------------------------------------------------
# A CBO tem nome proprio para cada ocupacao, e muitos nao sao o nome que as
# pessoas usam. Quem procura "desenvolvedor front-end" nao encontra nada:
# o governo chama de "Programador de Internet".
#
# A tabela esta em dicionarios/apelidos.csv e marca cada linha como:
#
#   exato=sim  -> e a mesma profissao, so com outro nome
#                 ("Dev" = "Analista de Desenvolvimento de Sistemas")
#   exato=nao  -> e o mais proximo que existe, mas NAO e a mesma coisa
#                 ("Cientista de Dados" -> "Administrador de Banco de Dados")
#
# A distincao importa para a tela: um aproximado tem de avisar o usuario, ou
# o produto mente. "Cientista de Dados" nao e DBA, e o salario de um nao
# responde pelo outro.
#
# ISSO TAMBEM E CONTEUDO DE PRODUTO. O feedback da validacao pediu uma tela de
# "profissoes em transformacao"; dizer "o governo ainda chama isso de
# Programador de Internet" e exatamente o tipo de coisa que ninguem conta.
#
# Nota: a CBO FOI atualizada e tem ocupacoes recentes. Existem
# "Analista de Midias Sociais" (253405), "Influenciador Digital" (253410) e
# "Oficial de Protecao de Dados Pessoais (DPO)" (142135).
# O que de fato nao existe: UX, UI, DevOps, SRE, Cientista de Dados.


def apelidos(destino=None):
    """Tabela de apelido -> codigo CBO, validada contra dim_ocupacao.

    Levanta erro se algum codigo nao existir ou estiver desativado: a tabela e
    escrita a mao e um codigo errado passa despercebido com facilidade.
    """
    destino = destino or config.DICIONARIOS
    df = pd.read_csv(destino / "apelidos.csv")
    df["exato"] = df["exato"].str.strip().eq("sim")

    oficiais = ocupacoes(destino)
    j = df.merge(oficiais[["cod_cbo", "nome", "desativada"]], on="cod_cbo",
                 how="left")

    faltando = j[j["nome"].isna()]
    if len(faltando):
        raise ValueError(
            "apelidos.csv aponta para CBO que nao existe: "
            + ", ".join(f"{r.apelido} -> {r.cod_cbo}"
                        for r in faltando.itertuples())
        )

    desativados = j[j["desativada"].fillna(False)]
    if len(desativados):
        raise ValueError(
            "apelidos.csv aponta para CBO desativado: "
            + ", ".join(f"{r.apelido} -> {r.cod_cbo}"
                        for r in desativados.itertuples())
        )

    return j[["apelido", "cod_cbo", "nome", "exato"]].rename(
        columns={"nome": "nome_oficial"}
    )
