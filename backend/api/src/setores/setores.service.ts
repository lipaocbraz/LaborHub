import { Injectable } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { Setor, SetoresQuery, SetoresResposta } from './setores.dto';

interface Linha {
  setor: string;
  admissoes: string;
  saldo: string;
  cidades: string;
  salario_entrada: string | null;
  admissoes_com_salario: string | null;
  ocupacoes: { cod_cbo: number; nome: string; admissoes: string }[] | null;
}

// A planilha do CAGED escreve "AqÜIcultura"; na tela tem de sair certo.
const corrigirNome = (nome: string) => nome.replace(/AqÜIcultura/i, 'Aquicultura');

// Os 4 setores do README, nesta ordem quando empatam.
const SETORES = ['TI', 'Agro', 'Energia', 'Industria'];

// "Setores" em Empresas: o que o CAGED tem de verdade no lugar de empresas.
//
// CAGED e RAIS nao trazem o empregador, entao a lista de empresas so pode ser
// exemplo. O que eles trazem e o setor (secao CNAE) da contratacao, e
// dim_setor ja agrupa as secoes nos 4 setores do produto.
//
// Limite conhecido: a ingestao guarda, para cada cidade+ocupacao, a secao
// PREDOMINANTE (transformar.py). As admissoes daquela combinacao inteira
// contam para esse setor. Para os totais de um setor isto e uma boa
// aproximacao, nao uma contagem exata, e a metodologia diz isso.
@Injectable()
export class SetoresService {
  constructor(private readonly banco: BancoService) {}

  async listar(q: SetoresQuery): Promise<SetoresResposta> {
    let competencia = q.competencia;
    if (!competencia) {
      const r = await this.banco.consultar<{ competencia: string | null }>(
        `SELECT max(competencia) AS competencia FROM fato_mercado_mensal`,
      );
      competencia = r[0]?.competencia ?? '';
    }
    const uf = q.uf ?? null;

    const secoes = await this.banco.consultar<{ setor: string; nome: string }>(
      `SELECT setor_produto AS setor, nome FROM dim_setor
        WHERE setor_produto IS NOT NULL ORDER BY cod_secao`,
    );

    const linhas = await this.banco.consultar<Linha>(
      `WITH base AS (
         SELECT s.setor_produto AS setor, f.cod_cbo, f.cod_ibge, f.admissoes, f.saldo,
                f.salario_mediano, f.amostra
           FROM fato_mercado_mensal f
           JOIN dim_setor s USING (cod_secao)
           JOIN dim_municipio m USING (cod_ibge)
          WHERE f.competencia = $1 AND s.setor_produto IS NOT NULL
            AND ($2::text IS NULL OR m.uf = $2)
       ), ocup AS (
         SELECT setor, cod_cbo, sum(admissoes) AS admissoes,
                row_number() OVER (PARTITION BY setor ORDER BY sum(admissoes) DESC, cod_cbo) AS pos
           FROM base GROUP BY setor, cod_cbo
       )
       SELECT b.setor,
              sum(b.admissoes) AS admissoes,
              sum(b.saldo) AS saldo,
              count(DISTINCT b.cod_ibge) AS cidades,
              round(sum(b.salario_mediano * b.admissoes) FILTER (WHERE b.amostra >= $3)
                    / nullif(sum(b.admissoes) FILTER (WHERE b.amostra >= $3), 0), 2) AS salario_entrada,
              sum(b.admissoes) FILTER (WHERE b.amostra >= $3) AS admissoes_com_salario,
              (SELECT json_agg(json_build_object('cod_cbo', o.cod_cbo, 'nome', d.nome, 'admissoes', o.admissoes)
                               ORDER BY o.pos)
                 FROM ocup o JOIN dim_ocupacao d USING (cod_cbo)
                WHERE o.setor = b.setor AND o.pos <= $4 AND o.admissoes > 0) AS ocupacoes
         FROM base b
        GROUP BY b.setor`,
      [competencia, uf, q.amostraMinima, q.ocupacoes],
    );

    const porSetor = new Map(linhas.map((l) => [l.setor, l]));
    const setores: Setor[] = SETORES.map((nome) => {
      const l = porSetor.get(nome);
      return {
        setor: nome,
        secoes: secoes.filter((s) => s.setor === nome).map((s) => corrigirNome(s.nome)),
        admissoes: Number(l?.admissoes ?? 0),
        saldo: Number(l?.saldo ?? 0),
        cidades: Number(l?.cidades ?? 0),
        salarioEntrada: l?.salario_entrada == null ? null : Number(l.salario_entrada),
        admissoesComSalario: Number(l?.admissoes_com_salario ?? 0),
        ocupacoes: (l?.ocupacoes ?? []).map((o) => ({
          codigoCbo: o.cod_cbo,
          nome: o.nome,
          admissoes: Number(o.admissoes),
        })),
      };
    });
    // sort e estavel: setores empatados ficam na ordem do README.
    setores.sort((a, b) => b.admissoes - a.admissoes);

    return {
      competencia,
      uf,
      setores,
      metodologia: {
        fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego)',
        competencia,
        setor:
          'Secoes CNAE agrupadas em dim_setor. Cada cidade+ocupacao conta inteira para a secao que ' +
          'mais contratou ali no mes, entao os totais por setor sao uma aproximacao.',
        salarioEntrada:
          `Media das medianas de admissao, ponderada pelas admissoes, so onde a amostra e >= ${q.amostraMinima}.`,
        aviso: 'Isto nao e lista de empresas: o CAGED nao identifica o empregador.',
      },
    };
  }
}
