"""Linha de comando da ingestao.

    python -m laborhub_ingestao.cli dicionarios
    python -m laborhub_ingestao.cli caged --de 202601 --ate 202609
    python -m laborhub_ingestao.cli caged --de 202609 --municipio 2611606
"""
from __future__ import annotations

import argparse
import logging
import sys

from . import carregar, config, dicionarios, transformar
from .fontes import caged, ibge, rais

log = logging.getLogger("laborhub")


def competencias(de: str, ate: str) -> list[str]:
    """Lista de AAAAMM entre de e ate, inclusive.

    >>> competencias("202611", "202702")
    ['202611', '202612', '202701', '202702']
    """
    ini, fim = int(de[:4]) * 12 + int(de[4:]) - 1, int(ate[:4]) * 12 + int(ate[4:]) - 1
    return [f"{m // 12:04d}{m % 12 + 1:02d}" for m in range(ini, fim + 1)]


def cmd_dicionarios(args) -> int:
    """Baixa os dicionarios e, com --carregar, grava as dimensoes no banco."""
    caged.baixar_layout()
    tabelas = dicionarios.extrair()
    ocu = dicionarios.ocupacoes()
    mun = ibge.municipios()
    log.info("%d ocupacoes (%d desativadas), %d municipios do IBGE",
             len(ocu), int(ocu.desativada.sum()), len(mun))

    if args.carregar:
        with carregar.conectar() as conn:
            carregar.carregar_municipios(conn, mun)
            carregar.carregar_ocupacoes(conn, ocu)
            carregar.carregar_setores(conn, tabelas["secao_cnae"],
                                      dicionarios.SETOR_PRODUTO)
            conn.commit()
            # depois de dim_ocupacao: a FK exige o CBO ja existir
            carregar.carregar_apelidos(conn, dicionarios.apelidos())
            conn.commit()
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
            agg = transformar.processar_competencia(arquivos, competencia=comp)
        except (caged.FonteIndisponivel, OSError, ValueError) as e:
            # Especifico de proposito: uma competencia que falha nao pode
            # derrubar as outras, mas erro de programacao tem de estourar
            # em vez de ser engolido aqui.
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

        if args.carregar:
            with carregar.conectar() as conn:
                carregar.registrar(conn, "caged", comp,
                                   arquivos="+".join(sorted(arquivos)))
                conn.commit()
                n = carregar.carregar_mercado(conn, agg, ibge.municipios())
                carregar.registrar(conn, "caged", comp,
                                   linhas_gravadas=n,
                                   concluido_em=_agora())
                conn.commit()

        if args.saida:
            destino = args.saida / f"caged_{comp}.csv"
            destino.parent.mkdir(parents=True, exist_ok=True)
            agg.to_csv(destino, index=False)
            log.info("gravado em %s", destino)

        if args.limpar:
            # Por ultimo de proposito: o --saida ainda precisa dos dados.
            # Depois de carregar, o texto nao serve mais, e sem isso um ano
            # de backfill deixa ~5 GB parados no cache.
            apagados = caged.limpar_competencia(comp)
            log.info("%s: %d arquivos apagados do cache", comp, apagados)

    return 1 if falhas else 0


def cmd_rais(args) -> int:
    """Baixa a RAIS de uma regiao e calcula as faixas Junior/Pleno/Senior.

    Esse recorte nao existe pronto em fonte nenhuma: e derivado do campo
    "Tempo Emprego". Os cortes entre niveis sao convencao nossa e estao em
    fontes.rais.NIVEIS.
    """
    arquivo = rais.baixar(args.regiao, args.ano)
    comt = rais.descompactar(arquivo)
    df = rais.faixas_por_nivel(comt, ano=args.ano,
                               amostra_minima=args.amostra_minima)

    if args.municipio:
        cod = transformar.ibge_para_caged(args.municipio)
        ocu = dicionarios.ocupacoes()
        r = df[df.cod_caged == cod].merge(ocu, on="cod_cbo", how="left")
        r["desativada"] = r.desativada.fillna(False).astype(bool)
        r = r[~r.desativada]
        ordem = {n: i for i, (n, _, _) in enumerate(rais.NIVEIS)}
        r = r.assign(_o=r.nivel.map(ordem)).sort_values(["amostra", "_o"],
                                                        ascending=[False, True])
        print(f"\n{r.cod_cbo.nunique()} ocupacoes com faixa por nivel:\n")
        print(r.head(args.top)[["nome", "nivel", "salario_min",
                                "salario_mediano", "salario_max", "amostra"]]
              .to_string(index=False))

    if args.carregar:
        with carregar.conectar() as conn:
            carregar.registrar(conn, "rais", str(args.ano),
                               arquivos=args.regiao)
            conn.commit()
            n = carregar.carregar_faixas(conn, df, ibge.municipios())
            carregar.registrar(conn, "rais", str(args.ano),
                               linhas_gravadas=n, concluido_em=_agora())
            conn.commit()

    if args.saida:
        args.saida.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(args.saida, index=False)
        log.info("gravado em %s", args.saida)

    return 0


def _agora():
    from datetime import datetime, timezone
    return datetime.now(timezone.utc)


def main(argv=None) -> int:
    from pathlib import Path

    p = argparse.ArgumentParser(prog="laborhub-ingestao")
    p.add_argument("-v", "--verbose", action="store_true")
    sub = p.add_subparsers(dest="cmd", required=True)

    d = sub.add_parser("dicionarios", help="baixa o layout e extrai os CSVs")
    d.add_argument("--carregar", action="store_true",
                   help="grava as dimensoes no Postgres")
    d.set_defaults(func=cmd_dicionarios)

    c = sub.add_parser("caged", help="baixa e agrega competencias do CAGED")
    c.add_argument("--de", required=True, metavar="AAAAMM")
    c.add_argument("--ate", metavar="AAAAMM", help="padrao: igual a --de")
    c.add_argument("--municipio", type=int, metavar="COD_IBGE",
                   help="imprime a tabela desse municipio (codigo IBGE, 7 digitos)")
    c.add_argument("--amostra-minima", type=int, default=30)
    c.add_argument("--top", type=int, default=20)
    c.add_argument("--carregar", action="store_true",
                   help="grava em fato_mercado_mensal")
    c.add_argument("--saida", type=Path, help="grava um CSV por competencia")
    c.add_argument("--limpar", action="store_true",
                   help="apaga os arquivos da competencia depois de "
                        "processar; um ano deixa ~5 GB de texto no cache")
    c.set_defaults(func=cmd_caged)

    rs = sub.add_parser("rais", help="faixas Junior/Pleno/Senior a partir da RAIS")
    rs.add_argument("--regiao", default="nordeste",
                    choices=sorted(rais.ARQUIVOS))
    rs.add_argument("--ano", type=int, default=2025)
    rs.add_argument("--amostra-minima", type=int, default=10)
    rs.add_argument("--municipio", type=int, metavar="COD_IBGE")
    rs.add_argument("--top", type=int, default=15)
    rs.add_argument("--carregar", action="store_true")
    rs.add_argument("--saida", type=Path)
    rs.set_defaults(func=cmd_rais)

    args = p.parse_args(argv)
    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(levelname)s %(message)s",
    )
    config.CACHE.mkdir(parents=True, exist_ok=True)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
