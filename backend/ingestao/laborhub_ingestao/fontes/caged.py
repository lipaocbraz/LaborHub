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


def tamanho_remoto(url: str) -> int | None:
    """Pergunta ao servidor o tamanho do arquivo, sem baixar.

    Serve para detectar download truncado. Devolve None se o servidor nao
    informar.
    """
    r = subprocess.run(
        ["curl", "-sS", "-I", "--connect-timeout", "30", "-m", "120", url],
        capture_output=True, text=True,
    )
    for linha in r.stdout.splitlines():
        if linha.lower().startswith("content-length:"):
            try:
                return int(linha.split(":", 1)[1].strip())
            except ValueError:
                return None
    return None


def _baixar(url: str, destino: Path, tentativas: int = 4) -> Path:
    """Baixa url para destino, retomando de onde parou se cair no meio.

    ARMADILHA MEDIDA: o FTP do Ministerio corta a transferencia em arquivo
    grande e o curl **sai com codigo 0**, como se tivesse dado certo. A RAIS
    do Nordeste tem 610 MB e veio truncada em 110 MB sem erro nenhum; o .7z
    so acusou o problema na hora de descompactar.

    Por isso aqui o sucesso NAO e o codigo de saida do curl: e o tamanho do
    arquivo bater com o que o servidor informou. Sem essa conferencia, uma
    competencia truncada entra no banco com dado faltando e ninguem percebe.
    """
    esperado = tamanho_remoto(url)

    if destino.exists() and destino.stat().st_size > 0:
        if esperado is None or destino.stat().st_size == esperado:
            log.info("cache: %s", destino.name)
            return destino
        log.warning("%s esta incompleto (%d de %d bytes), retomando",
                    destino.name, destino.stat().st_size, esperado)

    destino.parent.mkdir(parents=True, exist_ok=True)

    for tentativa in range(1, tentativas + 1):
        atual = destino.stat().st_size if destino.exists() else 0
        if esperado is not None and atual == esperado:
            return destino

        # ARMADILHA MEDIDA: o FTP do Ministerio ignora o comando REST de
        # retomada e manda o arquivo do inicio. O curl, que pediu para
        # retomar, ANEXA isso ao que ja tinha. O arquivo cresce alem do
        # tamanho real e fica corrompido: a RAIS chegou a 1,25 GB quando o
        # original tem 610 MB.
        # Se passou do tamanho, retomar nao funciona neste servidor: comeca
        # de novo, sem -C.
        if esperado is not None and atual > esperado:
            log.warning("%s passou do tamanho (%d > %d): a retomada deste "
                        "servidor nao funciona, recomecando do zero",
                        destino.name, atual, esperado)
            destino.unlink(missing_ok=True)
            atual = 0

        log.info("baixando %s (tentativa %d/%d, %d de %s bytes)",
                 destino.name, tentativa, tentativas, atual,
                 esperado if esperado is not None else "?")

        # -C - retoma de onde parou, em vez de recomecar do zero.
        # So pede retomada se ja existe pedaco em disco.
        comando = ["curl", "-sS", "--retry", "2", "--retry-delay", "5",
                   "--connect-timeout", "30", "-m", "3600",
                   "-o", str(destino), url]
        if atual:
            comando[1:1] = ["-C", "-"]

        r = subprocess.run(comando, capture_output=True, text=True)

        # Se a tentativa nao avancou nada, insistir nao resolve.
        depois = destino.stat().st_size if destino.exists() else 0
        if depois <= atual and atual:
            log.warning("tentativa %d nao avancou (%d bytes): pausando",
                        tentativa, depois)
            import time
            time.sleep(10)

        if esperado is None:
            # Sem Content-Length nao da para conferir: confia no curl.
            if r.returncode == 0 and destino.exists():
                return destino
            raise FonteIndisponivel(
                f"curl saiu com {r.returncode} ao baixar {url}\n"
                f"{r.stderr.strip()}"
            )

        if destino.exists() and destino.stat().st_size == esperado:
            log.info("%s completo (%d bytes)", destino.name, esperado)
            return destino

    tenho = destino.stat().st_size if destino.exists() else 0
    raise FonteIndisponivel(
        f"{destino.name} ficou incompleto depois de {tentativas} tentativas: "
        f"{tenho} de {esperado} bytes. O FTP do Ministerio corta transferencia "
        f"grande sem dar erro. Rode de novo: a retomada continua de onde parou."
    )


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


def baixar_em_faixas(
    url: str, destino: Path, pedaco: int = 32 * 1024 * 1024, tentativas: int = 5
) -> Path:
    """Baixa um arquivo grande pedindo faixas de bytes, e monta no fim.

    POR QUE ISSO EXISTE, em vez de um download simples:

    O FTP do Ministerio corta transferencia grande por volta de 50 a 100 MB,
    e o curl **sai com codigo 0** como se tivesse terminado. A RAIS do
    Nordeste tem 610 MB e nunca chegava inteira.

    Retomar com `curl -C -` tambem nao resolve: este servidor ignora o
    comando REST e manda o arquivo do inicio, enquanto o curl ANEXA ao que
    ja havia. O arquivo cresce sem parar: a RAIS chegou a 1,25 GB.

    Faixa de bytes (`--range`) funciona e foi verificada: o conteudo de uma
    faixa bate byte a byte com o do arquivo completo.

    A vantagem e ser determinista. Cada pedaco tem tamanho conhecido, entao
    da para conferir um por um, repetir so o que falhou e retomar a qualquer
    momento sem risco de duplicar nada.
    """
    total = tamanho_remoto(url)
    if total is None:
        raise FonteIndisponivel(
            f"o servidor nao informou o tamanho de {url}, "
            f"e sem isso nao da para baixar em faixas"
        )

    if destino.exists() and destino.stat().st_size == total:
        log.info("cache: %s (%d bytes)", destino.name, total)
        return destino

    partes = destino.parent / f"{destino.name}.partes"
    partes.mkdir(parents=True, exist_ok=True)

    faixas = [(i, min(i + pedaco - 1, total - 1)) for i in range(0, total, pedaco)]
    log.info("%s: %d bytes em %d pedacos de %d MB",
             destino.name, total, len(faixas), pedaco // 1024 // 1024)

    for n, (inicio, fim) in enumerate(faixas, 1):
        parte = partes / f"{n:04d}"
        tamanho = fim - inicio + 1

        if parte.exists() and parte.stat().st_size == tamanho:
            continue  # pedaco ja completo, pula

        for tentativa in range(1, tentativas + 1):
            r = subprocess.run(
                ["curl", "-sS", "--connect-timeout", "30", "-m", "900",
                 "--range", f"{inicio}-{fim}", "-o", str(parte), url],
                capture_output=True, text=True,
            )
            veio = parte.stat().st_size if parte.exists() else 0
            if veio == tamanho:
                log.info("pedaco %d/%d ok", n, len(faixas))
                break
            log.warning("pedaco %d/%d veio com %d de %d bytes (tentativa %d)",
                        n, len(faixas), veio, tamanho, tentativa)
            parte.unlink(missing_ok=True)
        else:
            raise FonteIndisponivel(
                f"pedaco {n} de {destino.name} falhou {tentativas} vezes. "
                f"Rode de novo: os pedacos prontos sao reaproveitados."
            )

    # Monta so quando TODOS os pedacos estao completos, para nunca existir um
    # arquivo final truncado que pareca bom.
    log.info("montando %s", destino.name)
    with destino.open("wb") as saida:
        for n in range(1, len(faixas) + 1):
            saida.write((partes / f"{n:04d}").read_bytes())

    final = destino.stat().st_size
    if final != total:
        destino.unlink()
        raise FonteIndisponivel(
            f"{destino.name} montado deu {final} bytes e nao {total}"
        )

    for p in partes.iterdir():
        p.unlink()
    partes.rmdir()

    log.info("%s completo: %d bytes", destino.name, final)
    return destino
def limpar_competencia(competencia: str) -> int:
    """Apaga do cache os arquivos de uma competencia ja processada.

    Devolve quantos arquivos foram removidos.

    Existe porque o backfill de um ano baixa 12 x 47 MB compactados que viram
    12 x 432 MB de texto. O que importa depois de carregar esta no banco, e
    manter 5 GB de .txt parado nao ajuda ninguem. Em maquina pequena, ou num
    disco efemero de nuvem, isso e a diferenca entre rodar e encher o disco.

    Nao reclama se o arquivo nao existir: a competencia pode ter vindo do
    cache de uma execucao anterior que ja limpou parte.
    """
    removidos = 0
    for tipo in config.ARQUIVOS_CAGED:
        for sufixo in (".7z", ".txt"):
            caminho = config.CACHE / f"CAGED{tipo}{competencia}{sufixo}"
            if caminho.exists():
                caminho.unlink()
                removidos += 1
        # as partes do download em faixas, se o 7z ficou pela metade
        partes = config.CACHE / f"CAGED{tipo}{competencia}.7z.partes"
        if partes.is_dir():
            for parte in partes.iterdir():
                parte.unlink()
            partes.rmdir()
            removidos += 1
    return removidos
