import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { CompararQuery, CompararResposta, LadoComparacao } from './comparar.dto';

const AMOSTRA_CONFIAVEL = 30;

interface LinhaLado {
  cod_cbo: number;
  nome: string;
  admissoes: number | null;
  saldo: number | null;
  salario_p25: string | null;
  salario_mediano: string | null;
  salario_p75: string | null;
  amostra: number | null;
}

const numero = (v: string | null): number | null => (v === null ? null : Number(v));

@Injectable()
export class CompararService {
  constructor(private readonly banco: BancoService) {}

  async comparar(q: CompararQuery): Promise<CompararResposta> {
    const mun = await this.banco.consultar<{ cod_ibge: number; nome: string; uf: string }>(
      `SELECT cod_ibge, nome, uf FROM dim_municipio WHERE cod_ibge = $1`,
      [q.municipio],
    );
    if (!mun.length) {
      throw new NotFoundException(
        `Municipio ${q.municipio} nao encontrado. Use o codigo IBGE de 7 digitos (Recife = 2611606).`,
      );
    }

    let competencia = q.competencia;
    if (!competencia) {
      const r = await this.banco.consultar<{ competencia: string | null }>(
        `SELECT max(competencia) AS competencia FROM fato_mercado_mensal`,
      );
      competencia = r[0]?.competencia ?? undefined;
      if (!competencia) throw new NotFoundException('Nenhuma competencia carregada.');
    }

    // LEFT JOIN a partir de dim_ocupacao: ocupacao que existe mas nao tem
    // linha no mes volta com campos nulos, em vez de sumir da resposta.
    const linhas = await this.banco.consultar<LinhaLado>(
      `SELECT o.cod_cbo, o.nome, f.admissoes, f.saldo,
              f.salario_p25, f.salario_mediano, f.salario_p75, f.amostra
         FROM dim_ocupacao o
         LEFT JOIN fato_mercado_mensal f
                ON f.cod_cbo = o.cod_cbo AND f.cod_ibge = $1 AND f.competencia = $2
        WHERE o.cod_cbo = ANY($3::int[])`,
      [q.municipio, competencia, [q.a, q.b]],
    );

    const achar = (cbo: number) => linhas.find((l) => l.cod_cbo === cbo);
    const la = achar(q.a);
    const lb = achar(q.b);
    const faltando = [q.a, q.b].filter((c) => !achar(c));
    if (faltando.length) {
      throw new NotFoundException(`Ocupacao(oes) nao encontrada(s) na CBO: ${faltando.join(', ')}.`);
    }

    const a = this.lado(la!);
    const b = this.lado(lb!);

    const ma = a.faixaSalarial?.mediana ?? null;
    const mb = b.faixaSalarial?.mediana ?? null;
    const diferenca =
      ma !== null && mb !== null && mb !== 0
        ? Math.round(((ma - mb) / mb) * 1000) / 10
        : null;

    return {
      competencia,
      municipio: { codigoIbge: mun[0].cod_ibge, nome: mun[0].nome, uf: mun[0].uf },
      a,
      b,
      diferencaMedianaPercentual: diferenca,
      metodologia: {
        fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego)',
        competencia,
        amostraConfiavel: AMOSTRA_CONFIAVEL,
        observacao:
          'Salarios de ADMISSAO no mes, nao de quem ja esta na carreira. Cobre apenas ' +
          'emprego formal. A diferenca percentual usa as duas medianas acima; se uma ' +
          'delas tem amostra pequena, a diferenca herda essa fragilidade.',
      },
    };
  }

  private lado(l: LinhaLado): LadoComparacao {
    const temDado = l.amostra !== null;
    const minimo = numero(l.salario_p25);
    const mediana = numero(l.salario_mediano);
    const maximo = numero(l.salario_p75);
    return {
      codigoCbo: l.cod_cbo,
      nome: l.nome,
      temDado,
      admissoes: l.admissoes === null ? null : Number(l.admissoes),
      saldo: l.saldo === null ? null : Number(l.saldo),
      amostra: l.amostra === null ? null : Number(l.amostra),
      faixaSalarial: temDado
        ? { minimo, mediana, maximo, valorUnico: minimo !== null && minimo === maximo }
        : null,
      amostraPequena: temDado && Number(l.amostra) < AMOSTRA_CONFIAVEL,
    };
  }
}
