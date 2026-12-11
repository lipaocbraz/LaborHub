import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { CidadeContratando, ContratandoQuery, ContratandoResposta } from './contratando.dto';

interface Linha {
  cod_ibge: number;
  nome: string;
  uf: string;
  admissoes: number;
  saldo: number;
  salario_mediano: string | null;
  amostra: number;
  total_admissoes: string;
  total_saldo: string;
  total_cidades: string;
}

// "Onde estao contratando": as cidades com mais admissoes de uma ocupacao.
//
// Existe porque CAGED e RAIS nao trazem vaga nem empregador (ver o aviso em
// Propostas). O que elas trazem de verdade e ONDE a ocupacao esta sendo
// contratada, e isso responde a mesma pergunta de quem procura vaga: para
// onde olhar. Nada aqui e vaga aberta, e a tela precisa dizer isso.
@Injectable()
export class ContratandoService {
  constructor(private readonly banco: BancoService) {}

  async listar(q: ContratandoQuery): Promise<ContratandoResposta> {
    const ocup = await this.banco.consultar<{ cod_cbo: number; nome: string }>(
      `SELECT cod_cbo, nome FROM dim_ocupacao WHERE cod_cbo = $1`,
      [q.ocupacao],
    );
    if (!ocup.length) {
      throw new NotFoundException(`Ocupacao ${q.ocupacao} nao encontrada. Use o codigo CBO de 6 digitos.`);
    }

    let competencia = q.competencia;
    if (!competencia) {
      const r = await this.banco.consultar<{ competencia: string | null }>(
        `SELECT max(competencia) AS competencia FROM fato_mercado_mensal`,
      );
      competencia = r[0]?.competencia ?? undefined;
      if (!competencia) throw new NotFoundException('Nenhuma competencia carregada.');
    }

    const uf = q.uf ?? null;

    // Os totais vem de uma janela sobre TODAS as cidades do recorte, antes do
    // LIMIT: a tela mostra "5.436 admissoes em 487 cidades" e lista so as 8
    // maiores. O salario so sai com amostra suficiente; o resto vira null.
    const linhas = await this.banco.consultar<Linha>(
      `WITH base AS (
         SELECT f.cod_ibge, m.nome, m.uf, f.admissoes, f.saldo, f.amostra,
                CASE WHEN f.amostra >= $4 THEN f.salario_mediano END AS salario_mediano
           FROM fato_mercado_mensal f
           JOIN dim_municipio m USING (cod_ibge)
          WHERE f.competencia = $1
            AND f.cod_cbo = $2
            AND ($3::text IS NULL OR m.uf = $3)
       )
       SELECT *,
              sum(admissoes) OVER () AS total_admissoes,
              sum(saldo)     OVER () AS total_saldo,
              count(*)       OVER () AS total_cidades
         FROM base
        ORDER BY admissoes DESC, cod_ibge
        LIMIT $5`,
      [competencia, q.ocupacao, uf, q.amostraMinima, q.limite],
    );

    const primeira = linhas[0];
    return {
      competencia,
      ocupacao: { codigoCbo: ocup[0].cod_cbo, nome: ocup[0].nome },
      uf,
      total: {
        admissoes: primeira ? Number(primeira.total_admissoes) : 0,
        saldo: primeira ? Number(primeira.total_saldo) : 0,
        cidades: primeira ? Number(primeira.total_cidades) : 0,
      },
      cidades: linhas.map(this.paraCidade),
      metodologia: {
        fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego)',
        competencia,
        ordem: 'cidades com mais admissoes da ocupacao no mes',
        salario: `mediana salarial de admissao, so quando ha pelo menos ${q.amostraMinima} admissoes`,
        aviso:
          'Isto nao e lista de vagas: CAGED e RAIS nao trazem vaga aberta nem empregador. ' +
          'E onde a ocupacao foi contratada no mes. Um mes so nao e tendencia, e cobre apenas emprego formal (CLT).',
      },
    };
  }

  private paraCidade = (l: Linha): CidadeContratando => ({
    codigoIbge: l.cod_ibge,
    nome: l.nome,
    uf: l.uf,
    admissoes: Number(l.admissoes),
    saldo: Number(l.saldo),
    salarioMediano: l.salario_mediano === null ? null : Number(l.salario_mediano),
    amostra: Number(l.amostra),
  });
}
