import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { FaixasQuery, FaixasResposta } from './salarios.dto';

/** Ordem de exibicao. estagiario fica primeiro mesmo sem nunca ter dado. */
const ORDEM = ['estagiario', 'junior', 'pleno', 'senior'];

const numero = (v: string | null) => (v === null ? null : Number(v));

@Injectable()
export class SalariosService {
  constructor(private readonly banco: BancoService) {}

  async faixas(q: FaixasQuery): Promise<FaixasResposta> {
    const ano = q.ano ?? 2025;

    const cab = await this.banco.consultar<{
      cod_ibge: number; mun: string; uf: string; nome: string;
    }>(
      `SELECT m.cod_ibge, m.nome AS mun, m.uf, o.nome
         FROM dim_municipio m, dim_ocupacao o
        WHERE m.cod_ibge = $1 AND o.cod_cbo = $2`,
      [q.municipio, q.ocupacao],
    );
    if (!cab.length) {
      throw new NotFoundException(
        `Municipio ${q.municipio} ou ocupacao ${q.ocupacao} nao encontrados. ` +
          `O municipio usa codigo IBGE de 7 digitos (Recife = 2611606).`,
      );
    }

    const linhas = await this.banco.consultar<{
      nivel: string; salario_min: string; salario_mediano: string;
      salario_max: string; amostra: number;
    }>(
      `SELECT nivel, salario_min, salario_mediano, salario_max, amostra
         FROM fato_faixa_nivel
        WHERE ano = $1 AND cod_ibge = $2 AND cod_cbo = $3`,
      [ano, q.municipio, q.ocupacao],
    );

    const niveis = linhas
      .map((l) => ({
        nivel: l.nivel,
        minimo: numero(l.salario_min)!,
        mediana: numero(l.salario_mediano)!,
        maximo: numero(l.salario_max)!,
        amostra: Number(l.amostra),
      }))
      .sort((a, b) => ORDEM.indexOf(a.nivel) - ORDEM.indexOf(b.nivel));

    const presentes = new Set(niveis.map((n) => n.nivel));

    return {
      codigoCbo: q.ocupacao,
      nome: cab[0].nome,
      municipio: { codigoIbge: cab[0].cod_ibge, nome: cab[0].mun, uf: cab[0].uf },
      ano,
      niveis,
      niveisSemDado: ORDEM.filter((n) => !presentes.has(n)),
      metodologia: {
        fonte: `RAIS ${ano} (Ministerio do Trabalho e Emprego)`,
        derivadoDe: 'campo "Tempo Emprego", em meses',
        cortes: {
          junior: 'ate 2 anos de emprego',
          pleno: '2 a 5 anos',
          senior: '5 anos ou mais',
        },
        filtros:
          'CLT urbano, vinculo ativo em 31/12, remuneracao maior que zero',
        aviso:
          'Nenhuma fonte publica classifica profissionais por nivel. O ' +
          'recorte e nosso, derivado do tempo de emprego. Estagiario nao ' +
          'aparece porque estagio nao gera vinculo empregaticio e por isso ' +
          'nao e declarado na RAIS.',
        naoCobre:
          'A RAIS cobre apenas emprego formal. Nao enxerga PJ nem informal.',
      },
    };
  }
}
