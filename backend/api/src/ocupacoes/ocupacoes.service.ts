import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { ListaOcupacoes, ListarOcupacoesQuery, OcupacaoResumo } from './ocupacoes.dto';

interface LinhaOcupacao {
  cod_cbo: number;
  nome: string;
  cod_secao: string | null;
  admissoes: number;
  saldo: number;
  salario_p25: string | null;
  salario_mediano: string | null;
  salario_p75: string | null;
  amostra: number;
  total: string;
}

/** O `pg` devolve NUMERIC como string, para nao perder precisao. */
const numero = (v: string | null): number | null => (v === null ? null : Number(v));

@Injectable()
export class OcupacoesService {
  constructor(private readonly banco: BancoService) {}

  /** Competencia mais recente carregada. Evita a tela ter de saber a data. */
  async competenciaMaisRecente(): Promise<string> {
    const r = await this.banco.consultar<{ competencia: string }>(
      `SELECT max(competencia) AS competencia FROM fato_mercado_mensal`,
    );
    const c = r[0]?.competencia;
    if (!c) {
      throw new NotFoundException(
        'Nenhuma competencia carregada. Rode a ingestao: ' +
          'laborhub-ingestao caged --de 202609 --carregar',
      );
    }
    return c;
  }

  async listar(q: ListarOcupacoesQuery): Promise<ListaOcupacoes> {
    const competencia = q.competencia ?? (await this.competenciaMaisRecente());

    const municipio = await this.banco.consultar<{
      cod_ibge: number; nome: string; uf: string;
    }>(`SELECT cod_ibge, nome, uf FROM dim_municipio WHERE cod_ibge = $1`, [
      q.municipio,
    ]);
    if (!municipio.length) {
      throw new NotFoundException(
        `Municipio ${q.municipio} nao encontrado. Use o codigo IBGE de 7 ` +
          `digitos (Recife = 2611606), nao o do CAGED de 6.`,
      );
    }

    const ordem = {
      admissoes: 'f.admissoes DESC',
      salario: 'f.salario_mediano DESC NULLS LAST',
      saldo: 'f.saldo DESC',
      nome: 'o.nome ASC',
    }[q.ordenarPor];

    const linhas = await this.banco.consultar<LinhaOcupacao>(
      `SELECT o.cod_cbo, o.nome, f.cod_secao, f.admissoes, f.saldo,
              f.salario_p25, f.salario_mediano, f.salario_p75, f.amostra,
              count(*) OVER () AS total
         FROM fato_mercado_mensal f
         JOIN dim_ocupacao o USING (cod_cbo)
        WHERE f.cod_ibge = $1
          AND f.competencia = $2
          AND f.amostra >= $3
          AND ($4::boolean OR NOT o.desativada)
        ORDER BY ${ordem}
        LIMIT $5 OFFSET $6`,
      [q.municipio, competencia, q.amostraMinima, q.incluirDesativadas,
       q.limite, q.deslocamento],
    );

    return {
      competencia,
      municipio: {
        codigoIbge: municipio[0].cod_ibge,
        nome: municipio[0].nome,
        uf: municipio[0].uf,
      },
      total: linhas.length ? Number(linhas[0].total) : 0,
      ocupacoes: linhas.map(this.paraResumo),
      metodologia: {
        fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego)',
        competencia,
        amostraMinima: q.amostraMinima,
        observacao:
          'Cobre apenas emprego formal com carteira assinada. Nao enxerga ' +
          'PJ nem trabalho informal. Salarios sao de admissao, nao de quem ' +
          'ja esta na carreira.',
      },
    };
  }

  private paraResumo = (l: LinhaOcupacao): OcupacaoResumo => {
    const minimo = numero(l.salario_p25);
    const mediana = numero(l.salario_mediano);
    const maximo = numero(l.salario_p75);

    return {
      codigoCbo: l.cod_cbo,
      nome: l.nome,
      secao: l.cod_secao,
      admissoes: Number(l.admissoes),
      saldo: Number(l.saldo),
      faixaSalarial: {
        minimo,
        mediana,
        maximo,
        // Piso de convencao coletiva: todo mundo entra ganhando o mesmo.
        // Acontece em 11% das ocupacoes e a tela precisa saber.
        valorUnico: minimo !== null && minimo === maximo,
      },
      amostra: Number(l.amostra),
    };
  };
}
