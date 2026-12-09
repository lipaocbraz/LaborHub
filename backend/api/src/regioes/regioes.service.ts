import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { OcupacoesService } from '../ocupacoes/ocupacoes.service';
import {
  DadoNivel,
  HierarquiaMunicipio,
  ListarRegioesQuery,
  MapaRegioes,
  Nivel,
  OcupacaoComConfianca,
  SubirNivelQuery,
} from './regioes.dto';

interface LinhaUf {
  regiao: string;
  uf: string;
  admissoes: string;
  saldo: string;
}

interface LinhaMunicipio {
  cod_ibge: number;
  nome: string;
  microrregiao: string | null;
  mesorregiao: string | null;
  uf: string;
  regiao: string;
}

/** Uma linha por nivel, com os agregados ja somados pelo banco. */
interface LinhaNivel {
  nivel: Nivel;
  amostra: string | null;
  admissoes: string | null;
  saldo: string | null;
  salario: string | null;
}

/** Do mais especifico ao mais amplo. A ordem importa: o primeiro suficiente vence. */
const ORDEM: Nivel[] = ['municipio', 'microrregiao', 'mesorregiao', 'uf', 'regiao', 'brasil'];

const FONTE = 'Novo CAGED (Ministerio do Trabalho e Emprego) e IBGE Localidades';

@Injectable()
export class RegioesService {
  constructor(
    private readonly banco: BancoService,
    private readonly ocupacoes: OcupacoesService,
  ) {}

  /** Brasil por regiao e UF. Alimenta o mapa e o card "Oportunidades pelo Brasil". */
  async mapa(q: ListarRegioesQuery): Promise<MapaRegioes> {
    const competencia = q.competencia ?? (await this.ocupacoes.competenciaMaisRecente());
    const ocupacao = q.ocupacao === undefined ? null : await this.buscarOcupacao(q.ocupacao);

    const linhas = await this.banco.consultar<LinhaUf>(
      `SELECT m.regiao, m.uf,
              sum(f.admissoes) AS admissoes,
              sum(f.saldo)     AS saldo
         FROM fato_mercado_mensal f
         JOIN dim_municipio m USING (cod_ibge)
        WHERE f.competencia = $1
          AND ($2::int IS NULL OR f.cod_cbo = $2)
        GROUP BY m.regiao, m.uf
        ORDER BY m.regiao, m.uf`,
      [competencia, q.ocupacao ?? null],
    );

    const porRegiao = new Map<string, MapaRegioes['regioes'][number]>();
    for (const l of linhas) {
      const r = porRegiao.get(l.regiao) ?? { nome: l.regiao, admissoes: 0, saldo: 0, ufs: [] };
      const admissoes = Number(l.admissoes);
      const saldo = Number(l.saldo);
      r.admissoes += admissoes;
      r.saldo += saldo;
      r.ufs.push({ uf: l.uf, admissoes, saldo });
      porRegiao.set(l.regiao, r);
    }

    return {
      competencia,
      ocupacao,
      regioes: [...porRegiao.values()],
      metodologia: {
        fonte: FONTE,
        competencia,
        observacao:
          'Admissoes e saldo sao somas exatas dos municipios. Cobre apenas ' +
          'emprego formal com carteira assinada.',
      },
    };
  }

  /** Municipio com a hierarquia do IBGE acima dele. */
  async hierarquia(codigoIbge: number): Promise<HierarquiaMunicipio> {
    const r = await this.banco.consultar<LinhaMunicipio>(
      `SELECT cod_ibge, nome, microrregiao, mesorregiao, uf, regiao
         FROM dim_municipio WHERE cod_ibge = $1`,
      [codigoIbge],
    );
    if (!r.length) {
      throw new NotFoundException(
        `Municipio ${codigoIbge} nao encontrado. Use o codigo IBGE de 7 ` +
          `digitos (Recife = 2611606), nao o do CAGED de 6.`,
      );
    }
    const m = r[0];
    return {
      codigoIbge: m.cod_ibge,
      nome: m.nome,
      microrregiao: m.microrregiao,
      mesorregiao: m.mesorregiao,
      uf: m.uf,
      regiao: m.regiao,
    };
  }

  /**
   * Dado de uma ocupacao num municipio, subindo de nivel ate a amostra bastar.
   *
   * Faz uma consulta so: todos os niveis saem do mesmo varrimento, com
   * FILTER. Sao no maximo ~5.570 linhas (uma por municipio) para a ocupacao.
   */
  async comConfianca(
    codigoIbge: number,
    codigoCbo: number,
    q: SubirNivelQuery,
  ): Promise<OcupacaoComConfianca> {
    const municipio = await this.hierarquia(codigoIbge);
    const ocupacao = await this.buscarOcupacao(codigoCbo);
    const competencia = q.competencia ?? (await this.ocupacoes.competenciaMaisRecente());

    // Microrregiao e mesorregiao repetem nome entre UFs, por isso o filtro
    // sempre leva a UF junto. Se a hierarquia nao foi carregada (null), a
    // comparacao com null da falso e o nivel volta zerado: e o esperado.
    const filtros: Record<Nivel, string> = {
      municipio: 'm.cod_ibge = $3',
      microrregiao: 'm.uf = $4 AND m.microrregiao = $5',
      mesorregiao: 'm.uf = $4 AND m.mesorregiao = $6',
      uf: 'm.uf = $4',
      regiao: 'm.regiao = $7',
      brasil: 'TRUE',
    };

    const colunas = ORDEM.map(
      (n) => `
        sum(f.amostra)   FILTER (WHERE ${filtros[n]}) AS ${n}_amostra,
        sum(f.admissoes) FILTER (WHERE ${filtros[n]}) AS ${n}_admissoes,
        sum(f.saldo)     FILTER (WHERE ${filtros[n]}) AS ${n}_saldo,
        sum(f.salario_mediano * f.amostra)
          FILTER (WHERE ${filtros[n]} AND f.salario_mediano IS NOT NULL)
          / nullif(sum(f.amostra)
          FILTER (WHERE ${filtros[n]} AND f.salario_mediano IS NOT NULL), 0)
          AS ${n}_salario`,
    ).join(',');

    const [linha] = await this.banco.consultar<Record<string, string | null>>(
      `SELECT ${colunas}
         FROM fato_mercado_mensal f
         JOIN dim_municipio m USING (cod_ibge)
        WHERE f.competencia = $1 AND f.cod_cbo = $2`,
      [
        competencia,
        codigoCbo,
        municipio.codigoIbge,
        municipio.uf,
        municipio.microrregiao,
        municipio.mesorregiao,
        municipio.regiao,
      ],
    );

    const nomes: Record<Nivel, string | null> = {
      municipio: municipio.nome,
      microrregiao: municipio.microrregiao,
      mesorregiao: municipio.mesorregiao,
      uf: municipio.uf,
      regiao: municipio.regiao,
      brasil: 'Brasil',
    };

    const niveis = ORDEM.map((nivel) =>
      this.paraNivel(
        {
          nivel,
          amostra: linha?.[`${nivel}_amostra`] ?? null,
          admissoes: linha?.[`${nivel}_admissoes`] ?? null,
          saldo: linha?.[`${nivel}_saldo`] ?? null,
          salario: linha?.[`${nivel}_salario`] ?? null,
        },
        nomes[nivel],
        q.amostraMinima,
      ),
    );

    const escolhido = niveis.find((n) => n.suficiente) ?? null;

    return {
      competencia,
      ocupacao,
      municipio,
      amostraMinima: q.amostraMinima,
      escolhido,
      subiuDeNivel: escolhido !== null && escolhido.nivel !== 'municipio',
      niveis,
      metodologia: {
        fonte: FONTE,
        competencia,
        amostraMinima: q.amostraMinima,
        observacao:
          'Acima do municipio, o salario e uma aproximacao: media das ' +
          'medianas municipais ponderada pela amostra. Admissoes e saldo ' +
          'sao somas exatas. Cobre apenas emprego formal.',
      },
    };
  }

  private paraNivel(l: LinhaNivel, nome: string | null, minimo: number): DadoNivel {
    // Hierarquia nao carregada: o nivel existe mas nao da para calcular.
    const semHierarquia = nome === null;
    const amostra = semHierarquia ? 0 : Number(l.amostra ?? 0);
    const salario = semHierarquia || l.salario === null ? null : Math.round(Number(l.salario) * 100) / 100;
    return {
      nivel: l.nivel,
      nome,
      amostra,
      admissoes: semHierarquia ? 0 : Number(l.admissoes ?? 0),
      saldo: semHierarquia ? 0 : Number(l.saldo ?? 0),
      salarioMediano: salario,
      suficiente: amostra >= minimo && salario !== null,
    };
  }

  private async buscarOcupacao(codigoCbo: number) {
    const r = await this.banco.consultar<{ cod_cbo: number; nome: string }>(
      `SELECT cod_cbo, nome FROM dim_ocupacao WHERE cod_cbo = $1`,
      [codigoCbo],
    );
    if (!r.length) {
      throw new NotFoundException(`Ocupacao CBO ${codigoCbo} nao encontrada.`);
    }
    return { codigoCbo: r[0].cod_cbo, nome: r[0].nome };
  }
}
