"""Caminhos, URLs e constantes. Nada de logica aqui."""
from __future__ import annotations

import os
from pathlib import Path

# ---------------------------------------------------------------------------
# Onde os arquivos baixados ficam. Fora do Git: sao centenas de MB.
# ---------------------------------------------------------------------------
RAIZ = Path(__file__).resolve().parent.parent
CACHE = Path(os.environ.get("LABORHUB_CACHE", RAIZ / ".cache"))
DICIONARIOS = RAIZ / "dicionarios"

# ---------------------------------------------------------------------------
# Novo CAGED — Ministerio do Trabalho e Emprego, programa PDET
# ---------------------------------------------------------------------------
# NOSONAR S5332 — protocolo em texto claro, e nao ha alternativa.
# O Ministerio publica os microdados APENAS por FTP sem criptografia.
# Testado em 09/12/2026: https, http e ftps no mesmo host nao respondem
# (timeout de 45s em https e http; conexao recusada na porta 990 do ftps).
#
# O risco aqui e baixo e vale registrar o porque: sao dados PUBLICOS e
# ANONIMOS, ja divulgados pelo governo, e nao enviamos credencial nenhuma
# (o acesso e anonimo). O que um atacante na rede poderia fazer e alterar o
# arquivo em transito; por isso a ingestao confere o tamanho contra o que o
# servidor informa antes de aceitar o download (ver fontes.caged._baixar).
#
# Se o Ministerio publicar por https algum dia, basta trocar esta linha.
FTP_CAGED = "ftp://ftp.mtps.gov.br/pdet/microdados/NOVO%20CAGED"

# ARMADILHA: o FTP guarda nome de arquivo em latin-1, entao uma URL montada
# em UTF-8 falha com erro de "arquivo nao encontrado". Precisa percent-encode
# byte a byte em latin-1:  a~ = %E3   c, = %E7
LAYOUT_CAGED = (
    f"{FTP_CAGED}/Layout%20N%E3o-identificado%20Novo%20Caged"
    f"%20Movimenta%E7%E3o.xlsx"
)

# O Leia-me oficial define TRES arquivos por competencia, e o saldo real
# so sai da soma dos tres:
#
#     saldo = MOV + FOR - EXC
#
#   MOV  movimentacoes declaradas dentro do prazo
#   FOR  declaradas fora do prazo
#   EXC  exclusoes (registro que foi cancelado)
#
# Citando o Leia-me: "a exclusao de uma admissao causa uma reducao no saldo
# e a exclusao de um desligamento causa uma elevacao do saldo".
#
# Usar so o MOV superestima o saldo. Era o bug da versao anterior do script.
ARQUIVOS_CAGED = ("MOV", "FOR", "EXC")

# ---------------------------------------------------------------------------
# Leitura do CSV
# ---------------------------------------------------------------------------
# Medido, nao assumido: `file` e inspecao de bytes confirmam UTF-8.
# Numero decimal vem com virgula, no padrao brasileiro.
ENCODING_CAGED = "utf-8"
SEP_CAGED = ";"
DECIMAL_CAGED = ","

# Processar em pedacos: um mes tem ~4,3 milhoes de linhas e 433 MB em texto.
# 12 meses nao cabem na memoria de uma vez.
TAMANHO_LOTE = 500_000

# ---------------------------------------------------------------------------
# Banco
# ---------------------------------------------------------------------------
DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql://laborhub:laborhub@localhost:5432/laborhub"
)


def url_mov(competencia: str, tipo: str) -> str:
    """URL do .7z de uma competencia. tipo e um de MOV, FOR, EXC.

    >>> url_mov("202609", "MOV").endswith("CAGEDMOV202609.7z")
    True
    """
    ano = competencia[:4]
    return f"{FTP_CAGED}/{ano}/{competencia}/CAGED{tipo}{competencia}.7z"
