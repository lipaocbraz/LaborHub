import { Injectable } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { BuscaQuery, RespostaBusca, ResultadoBusca } from './busca.dto';

/** Tira acento e caixa, igual ao que a ingestao gravou em apelido_busca. */
const normalizar = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

interface Linha {
  cod_cbo: number;
  nome: string;
  apelido: string | null;
  exato: boolean | null;
  admissoes: number | null;
  salario_mediano: string | null;
  amostra: number | null;
}

@Injectable()
export class BuscaService {
  constructor(private readonly banco: BancoService) {}

  async buscar(q: BuscaQuery): Promise<RespostaBusca> {
    const termo = `%${normalizar(q.termo)}%`;

    // Duas fontes de acerto, unidas:
    //   1. o nome oficial da CBO
    //   2. a tabela de apelidos
    // Ordena por acerto exato primeiro, depois por volume de admissoes:
    // quem busca "dev" quer a ocupacao com gente, nao a mais obscura.
    const linhas = await this.banco.consultar<Linha>(
      `WITH achados AS (
         SELECT o.cod_cbo, o.nome, a.apelido, a.exato
           FROM ocupacao_apelido a
           JOIN dim_ocupacao o USING (cod_cbo)
          WHERE a.apelido_busca LIKE $1
         UNION
         SELECT o.cod_cbo, o.nome, NULL, TRUE
           FROM dim_ocupacao o
          WHERE NOT o.desativada
            AND translate(lower(o.nome),
                  'áàâãäéèêëíìîïóòôõöúùûüçñ',
                  'aaaaaeeeeiiiiooooouuuucn') LIKE $1
       )
       SELECT ac.*, f.admissoes, f.salario_mediano, f.amostra
         FROM achados ac
         LEFT JOIN fato_mercado_mensal f
                ON f.cod_cbo = ac.cod_cbo
               AND f.cod_ibge = $2
               AND f.competencia = (SELECT max(competencia)
                                      FROM fato_mercado_mensal)
        ORDER BY ac.exato DESC NULLS LAST,
                 f.admissoes DESC NULLS LAST,
                 ac.nome
        LIMIT $3`,
      [termo, q.municipio ?? null, q.limite],
    );

    // Um CBO pode casar por varios apelidos. Mantem o primeiro, que a
    // ordenacao ja colocou como o melhor.
    const vistos = new Set<number>();
    const resultados: ResultadoBusca[] = [];
    for (const l of linhas) {
      if (vistos.has(l.cod_cbo)) continue;
      vistos.add(l.cod_cbo);
      resultados.push({
        codigoCbo: l.cod_cbo,
        nomeOficial: l.nome,
        casouPor: l.apelido,
        correspondenciaExata: l.exato ?? true,
        mercado:
          q.municipio && l.admissoes !== null
            ? {
                admissoes: Number(l.admissoes),
                salarioMediano:
                  l.salario_mediano === null ? null : Number(l.salario_mediano),
                amostra: Number(l.amostra),
              }
            : null,
      });
    }

    return {
      termo: q.termo,
      resultados,
      aviso:
        'UX, UI, DevOps, SRE e Cientista de Dados nao existem na CBO, que e a ' +
        'classificacao oficial de ocupacoes. A busca devolve a ocupacao mais ' +
        'proxima, marcada com correspondenciaExata=false. A tela precisa ' +
        'avisar o usuario nesses casos.',
    };
  }
}
