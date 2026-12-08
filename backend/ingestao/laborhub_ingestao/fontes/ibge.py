"""API de Localidades do IBGE.

E a unica fonte do projeto que e API de verdade: JSON, sem cadastro, sem
chave e sem limite documentado. Todas as outras sao arquivo em FTP.

Serve duas coisas:

1. O codigo IBGE de 7 digitos, que o CAGED nao tem. Sem isso a tabela
   dim_municipio nao fecha.
2. A hierarquia acima do municipio (microrregiao, mesorregiao, regiao
   imediata, intermediaria, UF, regiao). Isso resolve um problema real:
   se "Olinda" tem amostra pequena para uma profissao, da para subir para
   "Metropolitana de Recife" e mostrar o numero com confianca.
"""
from __future__ import annotations

import json
import logging
import urllib.request
from pathlib import Path

import pandas as pd

from .. import config

log = logging.getLogger(__name__)

API = "https://servicodados.ibge.gov.br/api/v1/localidades"


def _buscar(caminho: str) -> list[dict]:
    url = f"{API}/{caminho}"
    log.info("GET %s", url)
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def baixar_municipios(cache=None) -> Path:
    """Baixa os 5.570 municipios com a hierarquia completa. ~5 MB de JSON."""
    cache = cache or config.CACHE
    destino = cache / "ibge_municipios.json"
    if destino.exists() and destino.stat().st_size > 0:
        log.info("cache: %s", destino.name)
        return destino

    dados = _buscar("municipios")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    log.info("%d municipios", len(dados))
    return destino


def municipios(cache=None) -> pd.DataFrame:
    """Tabela dim_municipio, com os DOIS codigos e a hierarquia.

    O codigo do CAGED sai dos 6 primeiros digitos do codigo IBGE: o CAGED
    corta o digito verificador. Ver transformar.ibge_para_caged.
    """
    caminho = baixar_municipios(cache)
    dados = json.loads(caminho.read_text(encoding="utf-8"))

    linhas = []
    for m in dados:
        # A hierarquia vem por dois caminhos diferentes e nem todo municipio
        # tem os dois. Usamos microrregiao como principal e regiao-imediata
        # como reserva.
        micro = m.get("microrregiao") or {}
        meso = micro.get("mesorregiao") or {}
        uf = meso.get("UF") or {}

        if not uf:
            imediata = m.get("regiao-imediata") or {}
            intermediaria = imediata.get("regiao-intermediaria") or {}
            uf = intermediaria.get("UF") or {}

        regiao = uf.get("regiao") or {}

        linhas.append(
            {
                "cod_ibge": m["id"],
                "cod_caged": int(str(m["id"])[:6]),
                "nome": m["nome"],
                "uf": uf.get("sigla"),
                "regiao": regiao.get("nome"),
                "microrregiao": micro.get("nome"),
                "mesorregiao": meso.get("nome"),
            }
        )

    df = pd.DataFrame(linhas)

    faltando = df[df.uf.isna()]
    if len(faltando):
        log.warning("%d municipios sem UF: %s", len(faltando),
                    faltando.nome.head(5).tolist())

    return df
