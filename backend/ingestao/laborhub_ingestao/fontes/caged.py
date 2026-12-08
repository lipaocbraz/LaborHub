"""Baixa e descompacta os microdados do Novo CAGED.

Nada de transformacao aqui: esta camada so coloca arquivo em disco.
"""
from __future__ import annotations

import logging
import subprocess
from pathlib import Path

from .. import config

log = logging.getLogger(__name__)


class FonteIndisponivel(RuntimeError):
    """O FTP do Ministerio nao entregou o arquivo."""


def _baixar(url: str, destino: Path) -> Path:
    """Baixa url para destino. Se o arquivo ja existe, nao baixa de novo."""
    if destino.exists() and destino.stat().st_size > 0:
        log.info("cache: %s", destino.name)
        return destino

    destino.parent.mkdir(parents=True, exist_ok=True)
    parcial = destino.with_suffix(destino.suffix + ".parcial")

    log.info("baixando %s", destino.name)
    r = subprocess.run(
        ["curl", "-sS", "--fail", "--retry", "3", "--retry-delay", "5",
         "--connect-timeout", "30", "-o", str(parcial), url],
        capture_output=True, text=True,
    )
    if r.returncode != 0:
        parcial.unlink(missing_ok=True)
        raise FonteIndisponivel(
            f"curl saiu com {r.returncode} ao baixar {url}\n{r.stderr.strip()}"
        )

    # Baixa para .parcial e so renomeia no fim: se cair no meio, o cache nao
    # fica com um arquivo truncado que parece completo na proxima execucao.
    parcial.rename(destino)
    return destino


def baixar_competencia(competencia: str, tipos=None) -> dict[str, Path]:
    """Baixa os .7z de uma competencia (AAAAMM).

    Devolve {tipo: caminho} apenas dos que existem. Competencias antigas nem
    sempre tem FOR e EXC, e isso e normal: a ausencia nao e erro.
    """
    tipos = tipos or config.ARQUIVOS_CAGED
    encontrados: dict[str, Path] = {}

    for tipo in tipos:
        destino = config.CACHE / f"CAGED{tipo}{competencia}.7z"
        try:
            encontrados[tipo] = _baixar(config.url_mov(competencia, tipo), destino)
        except FonteIndisponivel as e:
            if tipo == "MOV":
                raise  # sem MOV nao ha competencia nenhuma
            log.warning("%s nao existe em %s (normal)", tipo, competencia)
            log.debug("%s", e)

    return encontrados


def descompactar(arquivo_7z: Path) -> Path:
    """Extrai o .txt de dentro do .7z. Devolve o caminho do .txt."""
    esperado = arquivo_7z.with_suffix(".txt")
    if esperado.exists() and esperado.stat().st_size > 0:
        log.info("cache: %s", esperado.name)
        return esperado

    import py7zr

    log.info("descompactando %s", arquivo_7z.name)
    with py7zr.SevenZipFile(arquivo_7z, "r") as z:
        nomes = [n for n in z.getnames() if n.lower().endswith(".txt")]
        if not nomes:
            raise FonteIndisponivel(f"{arquivo_7z.name} nao contem .txt")
        z.extract(path=arquivo_7z.parent, targets=nomes[:1])

    extraido = arquivo_7z.parent / nomes[0]
    if extraido != esperado:
        extraido.rename(esperado)
    return esperado


def baixar_layout() -> Path:
    """Baixa o xlsx de layout, que traz todos os dicionarios de codigo.

    288 KB que traduzem 2.778 ocupacoes, 5.659 municipios e 1.357 atividades
    economicas. Ver a armadilha do encoding em config.LAYOUT_CAGED.
    """
    return _baixar(config.LAYOUT_CAGED, config.CACHE / "layout_caged.xlsx")
