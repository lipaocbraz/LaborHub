"""Linha de comando da ingestao.

    python -m laborhub_ingestao.cli dicionarios
    python -m laborhub_ingestao.cli caged --de 202601 --ate 202609
    python -m laborhub_ingestao.cli caged --de 202609 --municipio 2611606
"""
from __future__ import annotations

import argparse
import logging
import sys

from . import config, dicionarios, transformar
from .fontes import caged

log = logging.getLogger("laborhub")


def competencias(de: str, ate: str) -> list[str]:
    """Lista de AAAAMM entre de e ate, inclusive.

    >>> competencias("202611", "202702")
    ['202611', '202612', '202701', '202702']
    """
    ini, fim = int(de[:4]) * 12 + int(de[4:]) - 1, int(ate[:4]) * 12 + int(ate[4:]) - 1
    return [f"{m // 12:04d}{m % 12 + 1:02d}" for m in range(ini, fim + 1)]


def cmd_dicionarios(args) -> int:
    caged.baixar_layout()
    dicionarios.extrair()
    ocu, mun = dicionarios.ocupacoes(), dicionarios.municipios()
    log.info("%d ocupacoes (%d desativadas), %d municipios",
             len(ocu), int(ocu.desativada.sum()), len(mun))
    return 0


def cmd_caged(args) -> int:
    ocu = dicionarios.ocupacoes()
    falhas = 0

    # Uma competencia por vez, de proposito: 12 meses dao ~5 GB em texto e
    # nao cabem na memoria juntos.
    for comp in competencias(args.de, args.ate or args.de):
        log.info("--- %s ---", comp)
        try:
            arquivos = caged.baixar_competencia(comp)
            arquivos = {t: caged.descompactar(p) for t, p in arquivos.items()}
            agg = transformar.processar_competencia(arquivos)
        except Exception as e:                      # noqa: BLE001
            log.error("%s falhou: %s", comp, e)
            falhas += 1
            continue

        log.info("%s: %d linhas agregadas de %s",
                 comp, len(agg), "+".join(sorted(arquivos)))

        if args.municipio:
            cod = transformar.ibge_para_caged(args.municipio)
            r = agg[agg.cod_caged == cod].merge(ocu, on="cod_cbo", how="left")
            r["desativada"] = r.desativada.fillna(False).astype(bool)
            r = r[~r.desativada & (r.amostra >= args.amostra_minima)]
            print(f"\n{len(r)} ocupacoes com amostra >= {args.amostra_minima}:\n")
            print(
                r.nlargest(args.top, "admissoes")[
                    ["nome", "admissoes", "saldo", "salario_p25",
                     "salario_mediano", "salario_p75", "amostra"]
                ].to_string(index=False)
            )

        if args.saida:
            destino = args.saida / f"caged_{comp}.csv"
            destino.parent.mkdir(parents=True, exist_ok=True)
            agg.to_csv(destino, index=False)
            log.info("gravado em %s", destino)

    return 1 if falhas else 0


def main(argv=None) -> int:
    from pathlib import Path

    p = argparse.ArgumentParser(prog="laborhub-ingestao")
    p.add_argument("-v", "--verbose", action="store_true")
    sub = p.add_subparsers(dest="cmd", required=True)

    d = sub.add_parser("dicionarios", help="baixa o layout e extrai os CSVs")
    d.set_defaults(func=cmd_dicionarios)

    c = sub.add_parser("caged", help="baixa e agrega competencias do CAGED")
    c.add_argument("--de", required=True, metavar="AAAAMM")
    c.add_argument("--ate", metavar="AAAAMM", help="padrao: igual a --de")
    c.add_argument("--municipio", type=int, metavar="COD_IBGE",
                   help="imprime a tabela desse municipio (codigo IBGE, 7 digitos)")
    c.add_argument("--amostra-minima", type=int, default=30)
    c.add_argument("--top", type=int, default=20)
    c.add_argument("--saida", type=Path, help="grava um CSV por competencia")
    c.set_defaults(func=cmd_caged)

    args = p.parse_args(argv)
    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(levelname)s %(message)s",
    )
    config.CACHE.mkdir(parents=True, exist_ok=True)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
