"""Transforma os microdados brutos em agregados por municipio x ocupacao x mes.

Esta camada nao baixa nada e nao grava em banco. So recebe caminho de .txt e
devolve DataFrame. Isso deixa tudo aqui testavel sem rede e sem Postgres.
"""
from __future__ import annotations

import logging
from pathlib import Path

import pandas as pd

from . import config

log = logging.getLogger(__name__)

# Colunas que importam. Ler so estas em vez das 28 corta memoria e tempo.
COLUNAS = [
    "competênciamov",
    "município",
    "cbo2002ocupação",
    "seção",
    "saldomovimentação",
    "salário",
]

# saldomovimentação vale +1 para admissao e -1 para desligamento.
ADMISSAO = 1
DESLIGAMENTO = -1


def ibge_para_caged(cod_ibge: int | str) -> int:
    """Converte codigo IBGE (7 digitos) para o do CAGED (6 digitos).

    ARMADILHA QUE CUSTA UM DIA: o CAGED corta o digito verificador. Cruzar os
    dois sem converter retorna ZERO linhas, sem erro nenhum, e parece que o
    municipio nao tem dado.

    >>> ibge_para_caged(2611606)   # Recife
    261160
    >>> ibge_para_caged(261160)    # ja esta no formato do CAGED
    261160
    """
    s = str(cod_ibge)
    return int(s[:6]) if len(s) == 7 else int(s)


def caged_para_ibge(cod_caged: int, municipios: pd.DataFrame) -> int | None:
    """Volta do codigo do CAGED para o do IBGE, usando a tabela de municipios.

    Nao da para calcular: o digito verificador tem de ser consultado.
    """
    achado = municipios.loc[municipios["cod_caged"] == int(cod_caged), "cod_ibge"]
    return int(achado.iloc[0]) if len(achado) else None


def ler_arquivo(caminho: Path, sinal: int = 1) -> pd.DataFrame:
    """Le um .txt do CAGED em lotes e devolve as colunas que interessam.

    sinal = +1 para MOV e FOR (somam) e -1 para EXC (subtrai).
    Ver a explicacao de MOV + FOR - EXC em config.ARQUIVOS_CAGED.
    """
    lotes = []
    total = 0

    leitor = pd.read_csv(
        caminho,
        sep=config.SEP_CAGED,
        encoding=config.ENCODING_CAGED,
        decimal=config.DECIMAL_CAGED,
        usecols=COLUNAS,
        chunksize=config.TAMANHO_LOTE,
        dtype={
            "competênciamov": str,
            "município": "int32",
            "cbo2002ocupação": "int32",
            "seção": str,
            "saldomovimentação": "int8",
        },
        # salário fica como float: tem NA e valor com virgula decimal
    )

    for lote in leitor:
        total += len(lote)
        lote = lote.rename(
            columns={
                "competênciamov": "competencia",
                "município": "cod_caged",
                "cbo2002ocupação": "cod_cbo",
                "seção": "cod_secao",
                "saldomovimentação": "mov",
                "salário": "salario",
            }
        )
        lote["peso"] = lote["mov"] * sinal
        lotes.append(lote)

    log.info("%s: %d linhas", caminho.name, total)
    return pd.concat(lotes, ignore_index=True) if lotes else pd.DataFrame()


def agregar(bruto: pd.DataFrame) -> pd.DataFrame:
    """Agrega por competencia x municipio x ocupacao.

    Uma linha por combinacao, com contagem, saldo e percentis de salario.

    Tudo aqui e vetorizado de proposito. A versao com groupby.apply e lambda
    levava minutos em 4,3 milhoes de linhas; esta leva segundos.
    """
    if bruto.empty:
        return pd.DataFrame()

    df = bruto.copy()

    # Salario zero ou negativo nao e salario: e registro sem informacao.
    # Mantemos a linha para contar a movimentacao, mas o valor nao entra na
    # mediana, senao a mediana desaba.
    salario_valido = df["salario"].where(df["salario"] > 0)

    # So admissoes entram no calculo de salario. O salario de um desligamento
    # e o que a pessoa ganhava ao sair, que e outra coisa: misturar os dois na
    # mesma mediana nao responde "quanto pagam para entrar nessa carreira".
    eh_admissao = df["mov"] == ADMISSAO
    df["salario_admissao"] = salario_valido.where(eh_admissao)

    # Colunas pre-calculadas em vez de lambda dentro do groupby.
    df["adm_peso"] = df["peso"].where(eh_admissao, 0)
    df["desl_peso"] = (-df["peso"]).where(df["mov"] == DESLIGAMENTO, 0)

    chaves = ["competencia", "cod_caged", "cod_cbo"]
    g = df.groupby(chaves, observed=True, sort=False)

    out = g.agg(
        admissoes=("adm_peso", "sum"),
        desligamentos=("desl_peso", "sum"),
        saldo=("peso", "sum"),
        amostra=("salario_admissao", "count"),
    )

    # Os tres percentis de uma vez, depois abre em colunas.
    q = (
        g["salario_admissao"]
        .quantile([0.25, 0.50, 0.75])
        .unstack()
        .rename(columns={0.25: "salario_p25", 0.50: "salario_mediano",
                         0.75: "salario_p75"})
    )
    out = out.join(q).reset_index()

    # A secao CNAE predominante da combinacao. Uma ocupacao aparece em varios
    # setores (um analista de sistemas trabalha em banco e em industria), por
    # isso guardamos a mais frequente, nao a unica.
    # Conta e pega a maior, sem mode() dentro de apply.
    secao = (
        df.groupby(chaves + ["cod_secao"], observed=True, sort=False)
        .size()
        .reset_index(name="n")
        .sort_values("n")
        .drop_duplicates(subset=chaves, keep="last")[chaves + ["cod_secao"]]
    )
    out = out.merge(secao, on=chaves, how="left")

    for c in ("salario_mediano", "salario_p25", "salario_p75"):
        out[c] = out[c].round(2)

    colunas = chaves + ["cod_secao", "admissoes", "desligamentos", "saldo",
                        "salario_mediano", "salario_p25", "salario_p75",
                        "amostra"]
    return out[colunas]

def processar_competencia(arquivos: dict[str, Path]) -> pd.DataFrame:
    """Le MOV, FOR e EXC de uma competencia e devolve o agregado correto.

    arquivos e {tipo: caminho}, como fontes.caged.baixar_competencia devolve.
    EXC entra com sinal negativo.
    """
    partes = []
    for tipo, caminho in sorted(arquivos.items()):
        sinal = -1 if tipo == "EXC" else 1
        partes.append(ler_arquivo(caminho, sinal=sinal))

    if not partes:
        return pd.DataFrame()

    return agregar(pd.concat(partes, ignore_index=True))
