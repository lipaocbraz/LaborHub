import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { OcupacoesService } from '../ocupacoes/ocupacoes.service';
import { Comparacao, CompararQuery, FaixaNivel, OcupacaoComparada, PontoTendencia } from './comparar.dto';

interface LinhaMes {
  competencia: string;
  cod_cbo: number;
  admissoes: number;
  desligamentos: number;
  saldo: number;
  salario_p25: string | null;
  salario_mediano: string | null;
  salario_p75: string | null;
  amostra: number;
}

interface LinhaNivel {
  cod_cbo: number;
  ano: number;
  nivel: string;
  salario_min: string;
  salario_mediano: string;
  salario_max: string;
  amostra: number;
}

const numero = (v: string | null): number | null => (v === null ? null : Number(v));

/** Ordem de exibicao dos niveis, do primeiro emprego ao senior. */
const ORDEM_NIVEL = ['estagiario', 'junior', 'pleno', 'senior'];

@Injectable()
export class CompararService {
  constructor(
    private readonly banco: BancoService,
    private readonly ocupacoes: OcupacoesService,
  ) {}

  async comparar(q: CompararQuery): Promise<Comparacao> {
    const competencia = q.competencia ?? (await this.ocupacoes.competenciaMaisRecente());

    const municipio = await this.banco.consultar<{ cod_ibge: number; nome: string; uf: string }>(
      `SELECT cod_ibge, nome, uf FROM dim_municipio WHERE cod_ibge = $1`,
      [q.municipio],
    );
    if (!municipio.length) {
      throw new NotFoundException(
        `Municipio ${q.municipio} nao encontrado. Use o codigo IBGE de 7 ` +
          `digitos (Recife = 2611606), nao o do CAGED de 6.`,
      );
    }

    const nomes = await this.banco.consultar<{ cod_cbo: number; nome: string }>(
      `SELECT cod_cbo, nome FROM dim_ocupacao WHERE cod_cbo = ANY($1::int[])`,
      [q.ocupacoes],
    );
    const faltando = q.ocupacoes.filter((c) => !nomes.some((n) => n.cod_cbo === c));
    if (faltando.length) {
      throw new NotFoundException(`Ocupacao CBO ${faltando.join(', ')} nao encontrada.`);
    }

    // 12 meses terminando na competencia. A competencia e AAAAMM em texto,
    // entao a janela e calculada no banco para acertar a virada de ano.
    const meses = await this.banco.consultar<LinhaMes>(
      `SELECT competencia, cod_cbo, admissoes, desligamentos, saldo,
              salario_p25, salario_mediano, salario_p75, amostra
         FROM fato_mercado_mensal
        WHERE cod_ibge = $1
          AND cod_cbo = ANY($2::int[])
          AND competencia <= $3
          AND competencia > to_char(to_date($3, 'YYYYMM') - interval '12 months', 'YYYYMM')
        ORDER BY competencia`,
      [q.municipio, q.ocupacoes, competencia],
    );

    // RAIS e anual: pega o ano mais recente que existir para o municipio.
    const niveis = await this.banco.consultar<LinhaNivel>(
      `SELECT cod_cbo, ano, nivel, salario_min, salario_mediano, salario_max, amostra
         FROM fato_faixa_nivel
        WHERE cod_ibge = $1
          AND cod_cbo = ANY($2::int[])
          AND ano = (SELECT max(ano) FROM fato_faixa_nivel WHERE cod_ibge = $1)`,
      [q.municipio, q.ocupacoes],
    );

    // Mantem a ordem que o usuario pediu: a tela mostra lado a lado.
    const ocupacoes = q.ocupacoes.map((cbo) =>
      this.montar(
        cbo,
        nomes.find((n) => n.cod_cbo === cbo)!.nome,
        meses.filter((m) => m.cod_cbo === cbo),
        niveis.filter((n) => n.cod_cbo === cbo),
        competencia,
        q.amostraMinima,
      ),
    );

    return {
      competencia,
      municipio: { codigoIbge: municipio[0].cod_ibge, nome: municipio[0].nome, uf: municipio[0].uf },
      amostraMinima: q.amostraMinima,
      ocupacoes,
      metodologia: {
        fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego); faixas por nivel da RAIS',
        competencia,
        amostraMinima: q.amostraMinima,
        observacao:
          'Cobre apenas emprego formal com carteira assinada. Salarios sao de ' +
          'admissao. Rotatividade = desligamentos / admissoes no mes. Nao ' +
          'temos fonte para candidatos por vaga (issue #26).',
      },
    };
  }

  private montar(
    codigoCbo: number,
    nome: string,
    meses: LinhaMes[],
    niveis: LinhaNivel[],
    competencia: string,
    amostraMinima: number,
  ): OcupacaoComparada {
    const atual = meses.find((m) => m.competencia === competencia);

    const tendencia: PontoTendencia[] = meses.map((m) => ({
      competencia: m.competencia,
      admissoes: Number(m.admissoes),
      saldo: Number(m.saldo),
      salarioMediano: numero(m.salario_mediano),
      amostra: Number(m.amostra),
    }));

    const faixasPorNivel: FaixaNivel[] = niveis
      .map((n) => ({
        nivel: n.nivel,
        ano: Number(n.ano),
        minimo: Number(n.salario_min),
        mediana: Number(n.salario_mediano),
        maximo: Number(n.salario_max),
        amostra: Number(n.amostra),
      }))
      .sort((a, b) => ORDEM_NIVEL.indexOf(a.nivel) - ORDEM_NIVEL.indexOf(b.nivel));

    const minimo = atual ? numero(atual.salario_p25) : null;
    const mediana = atual ? numero(atual.salario_mediano) : null;
    const maximo = atual ? numero(atual.salario_p75) : null;
    const valorUnico = minimo !== null && minimo === maximo;

    const admissoes = atual ? Number(atual.admissoes) : 0;
    const desligamentos = atual ? Number(atual.desligamentos) : 0;
    const amostra = atual ? Number(atual.amostra) : 0;
    const saldoPeriodo = tendencia.reduce((s, t) => s + t.saldo, 0);

    return {
      codigoCbo,
      nome,
      temDados: atual !== undefined,
      admissoes,
      desligamentos,
      saldo: atual ? Number(atual.saldo) : 0,
      faixaSalarial: { minimo, mediana, maximo, valorUnico },
      amostra,
      amostraSuficiente: amostra >= amostraMinima,
      tendencia,
      faixasPorNivel,
      grauInstrucaoMaisComum: null,
      sinais: {
        rotatividade: admissoes > 0 ? Math.round((desligamentos / admissoes) * 100) / 100 : null,
        encolhendo: tendencia.length > 0 && saldoPeriodo < 0,
        salarioTravado: valorUnico,
      },
    };
  }
}
