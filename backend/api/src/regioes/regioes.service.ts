import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { RegiaoNo, RegioesQuery, RegioesResposta, UfNo } from './regioes.dto';

const METODOLOGIA = {
  fonte: 'IBGE (hierarquia) e Novo CAGED (totais de admissoes e saldo)',
  observacao:
    'Totais cobrem apenas emprego formal com carteira assinada. Municipio sem linha no mes ' +
    'volta com totais null: nao ha dado, e nao zero.',
};

@Injectable()
export class RegioesService {
  constructor(private readonly banco: BancoService) {}

  private async competencia(c?: string): Promise<string> {
    if (c) return c;
    const r = await this.banco.consultar<{ competencia: string | null }>(
      `SELECT max(competencia) AS competencia FROM fato_mercado_mensal`,
    );
    const v = r[0]?.competencia;
    if (!v) throw new NotFoundException('Nenhuma competencia carregada.');
    return v;
  }

  async listar(q: RegioesQuery): Promise<RegioesResposta> {
    const competencia = await this.competencia(q.competencia);
    return q.uf ? this.municipiosDaUf(q.uf, competencia) : this.arvore(competencia);
  }

  private async arvore(competencia: string): Promise<RegioesResposta> {
    const linhas = await this.banco.consultar<{
      regiao: string; uf: string; municipios: string; admissoes: string | null; saldo: string | null;
    }>(
      `SELECT m.regiao, m.uf,
              count(DISTINCT m.cod_ibge) AS municipios,
              sum(f.admissoes) AS admissoes,
              sum(f.saldo)     AS saldo
         FROM dim_municipio m
         LEFT JOIN fato_mercado_mensal f
                ON f.cod_ibge = m.cod_ibge AND f.competencia = $1
        GROUP BY m.regiao, m.uf
        ORDER BY m.regiao, m.uf`,
      [competencia],
    );

    // sum() sem nenhuma linha e NULL: significa "sem dado", nao zero.
    const porRegiao = new Map<string, RegiaoNo>();
    for (const l of linhas) {
      const temDado = l.admissoes !== null;
      const uf: UfNo = {
        uf: l.uf,
        municipios: Number(l.municipios),
        totais: temDado
          ? { admissoes: Number(l.admissoes), saldo: Number(l.saldo) }
          : null,
      };
      const r = porRegiao.get(l.regiao) ?? { nome: l.regiao, totais: null, ufs: [] };
      r.ufs.push(uf);
      if (uf.totais) {
        r.totais = {
          admissoes: (r.totais?.admissoes ?? 0) + uf.totais.admissoes,
          saldo: (r.totais?.saldo ?? 0) + uf.totais.saldo,
        };
      }
      porRegiao.set(l.regiao, r);
    }
    return { competencia, regioes: [...porRegiao.values()], metodologia: METODOLOGIA };
  }

  private async municipiosDaUf(uf: string, competencia: string): Promise<RegioesResposta> {
    const linhas = await this.banco.consultar<{
      cod_ibge: number; nome: string; admissoes: string | null; saldo: string | null;
    }>(
      `SELECT m.cod_ibge, m.nome,
              sum(f.admissoes) AS admissoes, sum(f.saldo) AS saldo
         FROM dim_municipio m
         LEFT JOIN fato_mercado_mensal f
                ON f.cod_ibge = m.cod_ibge AND f.competencia = $2
        WHERE m.uf = $1
        GROUP BY m.cod_ibge, m.nome
        ORDER BY m.nome`,
      [uf, competencia],
    );
    if (!linhas.length) {
      throw new NotFoundException(`UF ${uf} nao encontrada. Use a sigla, ex: PE.`);
    }
    return {
      competencia,
      uf,
      municipios: linhas.map((l) => ({
        codigoIbge: l.cod_ibge,
        nome: l.nome,
        // sum() de nenhuma linha e NULL: preservamos como "sem dado".
        totais:
          l.admissoes === null
            ? null
            : { admissoes: Number(l.admissoes), saldo: Number(l.saldo) },
      })),
      metodologia: METODOLOGIA,
    };
  }
}
