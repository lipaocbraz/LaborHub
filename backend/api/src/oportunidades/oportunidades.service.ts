import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { Oportunidade, OportunidadesQuery, OportunidadesResposta } from './oportunidades.dto';

interface Linha {
  cod_cbo: number;
  nome: string;
  cod_secao: string | null;
  admissoes: number;
  saldo: number;
  salario_mediano: string;
  mediana_municipio: string;
  amostra: number;
  pct_volume: string;
  total: string;
}

@Injectable()
export class OportunidadesService {
  constructor(private readonly banco: BancoService) {}

  async listar(q: OportunidadesQuery): Promise<OportunidadesResposta> {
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

    // Universo = ocupacoes ativas, com amostra minima e salario conhecido.
    // Todas as referencias (percentil de volume e mediana do municipio) sao
    // calculadas DENTRO desse universo, para nao misturar ruido de amostra pequena.
    const linhas = await this.banco.consultar<Linha>(
      `WITH universo AS (
         SELECT o.cod_cbo, o.nome, f.cod_secao, f.admissoes, f.saldo,
                f.salario_mediano, f.amostra,
                percent_rank() OVER (ORDER BY f.admissoes) AS pct_volume
           FROM fato_mercado_mensal f
           JOIN dim_ocupacao o USING (cod_cbo)
          WHERE f.cod_ibge = $1
            AND f.competencia = $2
            AND f.amostra >= $3
            AND f.salario_mediano IS NOT NULL
            AND NOT o.desativada
       ),
       ref AS (
         SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY salario_mediano)
                  AS mediana_municipio
           FROM universo
       ),
       base AS (
         SELECT u.*, r.mediana_municipio FROM universo u CROSS JOIN ref r
       )
       SELECT *, count(*) OVER () AS total
         FROM base
        WHERE saldo > 0
          AND pct_volume < $4
          AND salario_mediano > mediana_municipio
        ORDER BY salario_mediano DESC, cod_cbo
        LIMIT $5`,
      [q.municipio, competencia, q.amostraMinima, q.percentilVolume, q.limite],
    );

    return {
      competencia,
      municipio: { codigoIbge: mun[0].cod_ibge, nome: mun[0].nome, uf: mun[0].uf },
      total: linhas.length ? Number(linhas[0].total) : 0,
      oportunidades: linhas.map(this.paraOportunidade),
      metodologia: {
        fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego)',
        competencia,
        criterios: [
          `amostra >= ${q.amostraMinima} admissoes com salario valido`,
          'saldo do mes positivo (contrata mais do que desliga)',
          `volume de admissoes abaixo do percentil ${q.percentilVolume} do municipio`,
          'mediana salarial de admissao acima da mediana do municipio',
        ],
        aviso:
          '"Pouco conhecida" nao e medida por nenhuma base publica. Usamos baixo volume de ' +
          'contratacao como proxy, o que e uma convencao nossa e precisa aparecer na tela. ' +
          'Um mes so de saldo positivo nao e tendencia. Cobre apenas emprego formal.',
      },
    };
  }

  private paraOportunidade = (l: Linha): Oportunidade => ({
    codigoCbo: l.cod_cbo,
    nome: l.nome,
    secao: l.cod_secao,
    admissoes: Number(l.admissoes),
    saldo: Number(l.saldo),
    salarioMediano: Number(l.salario_mediano),
    medianaDoMunicipio: Number(l.mediana_municipio),
    amostra: Number(l.amostra),
    percentilVolume: Math.round(Number(l.pct_volume) * 100) / 100,
  });
}
