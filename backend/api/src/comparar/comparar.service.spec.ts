import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BancoService } from '../banco/banco.service';
import { OcupacoesService } from '../ocupacoes/ocupacoes.service';
import { CompararQuery } from './comparar.dto';
import { CompararService } from './comparar.service';

/** Banco simulado, como nos outros specs: roda no CI sem docker. */
describe('CompararService', () => {
  let servico: CompararService;
  let consultar: jest.Mock;

  const RECIFE = [{ cod_ibge: 2611606, nome: 'Recife', uf: 'PE' }];
  const NOMES = [
    { cod_cbo: 317210, nome: 'Analista de Desenvolvimento de Sistemas' },
    { cod_cbo: 212405, nome: 'Analista de Sistemas' },
  ];

  const mes = (cod_cbo: number, competencia: string, over: Record<string, unknown> = {}) => ({
    competencia,
    cod_cbo,
    admissoes: 100,
    desligamentos: 90,
    saldo: 10,
    salario_p25: '2000.00',
    salario_mediano: '3000.00',
    salario_p75: '5000.00',
    amostra: 100,
    ...over,
  });

  const consulta = (q: Partial<CompararQuery> = {}) =>
    Object.assign(new CompararQuery(), {
      ocupacoes: [317210, 212405],
      municipio: 2611606,
      amostraMinima: 30,
      ...q,
    });

  /** Municipio, nomes, meses e niveis, nessa ordem de consulta. */
  const preparar = (meses: unknown[], niveis: unknown[] = []) =>
    consultar
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce(NOMES)
      .mockResolvedValueOnce(meses)
      .mockResolvedValueOnce(niveis);

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [
        CompararService,
        { provide: BancoService, useValue: { consultar } },
        {
          provide: OcupacoesService,
          useValue: { competenciaMaisRecente: jest.fn().mockResolvedValue('202609') },
        },
      ],
    }).compile();
    servico = mod.get(CompararService);
  });

  it('devolve as ocupacoes na ordem pedida, com o mes atual e a tendencia', async () => {
    preparar([
      mes(212405, '202608', { saldo: 3 }),
      mes(317210, '202608', { saldo: 5 }),
      mes(212405, '202609'),
      mes(317210, '202609', { salario_mediano: '3200.00' }),
    ]);

    const r = await servico.comparar(consulta());
    expect(r.ocupacoes.map((o) => o.codigoCbo)).toEqual([317210, 212405]);

    const [analista] = r.ocupacoes;
    expect(analista.temDados).toBe(true);
    expect(analista.faixaSalarial.mediana).toBe(3200);
    expect(analista.tendencia.map((t) => t.competencia)).toEqual(['202608', '202609']);
    expect(analista.tendencia[0].saldo).toBe(5);
  });

  it('calcula os sinais do lado ruim', async () => {
    preparar([
      mes(317210, '202608', { saldo: -30 }),
      mes(317210, '202609', { admissoes: 50, desligamentos: 60, saldo: -10 }),
      mes(212405, '202609', {
        salario_p25: '1810.60',
        salario_mediano: '1810.60',
        salario_p75: '1810.60',
      }),
    ]);

    const [analista, outra] = (await servico.comparar(consulta())).ocupacoes;
    expect(analista.sinais.rotatividade).toBe(1.2);
    expect(analista.sinais.encolhendo).toBe(true);
    expect(analista.sinais.salarioTravado).toBe(false);

    expect(outra.sinais.encolhendo).toBe(false);
    expect(outra.sinais.salarioTravado).toBe(true);
    expect(outra.faixaSalarial.valorUnico).toBe(true);
  });

  it('marca temDados=false quando a ocupacao nao aparece no mes', async () => {
    preparar([mes(317210, '202609'), mes(212405, '202607')]);

    const [, outra] = (await servico.comparar(consulta())).ocupacoes;
    expect(outra.temDados).toBe(false);
    expect(outra.faixaSalarial.mediana).toBeNull();
    expect(outra.sinais.rotatividade).toBeNull();
    expect(outra.amostraSuficiente).toBe(false);
    // o mes antigo continua na tendencia
    expect(outra.tendencia).toHaveLength(1);
  });

  it('avisa quando a amostra e pequena', async () => {
    preparar([mes(317210, '202609', { amostra: 12 }), mes(212405, '202609')]);
    const [analista, outra] = (await servico.comparar(consulta())).ocupacoes;
    expect(analista.amostraSuficiente).toBe(false);
    expect(outra.amostraSuficiente).toBe(true);
  });

  it('ordena as faixas por nivel do estagiario ao senior', async () => {
    const nivel = (n: string) => ({
      cod_cbo: 317210, ano: 2023, nivel: n,
      salario_min: '1000', salario_mediano: '2000', salario_max: '3000', amostra: 50,
    });
    preparar([mes(317210, '202609')], [nivel('senior'), nivel('estagiario'), nivel('pleno'), nivel('junior')]);

    const [analista, outra] = (await servico.comparar(consulta())).ocupacoes;
    expect(analista.faixasPorNivel.map((f) => f.nivel)).toEqual([
      'estagiario', 'junior', 'pleno', 'senior',
    ]);
    expect(outra.faixasPorNivel).toEqual([]);
  });

  it('deixa grau de instrucao null: ainda nao existe na base', async () => {
    preparar([mes(317210, '202609'), mes(212405, '202609')]);
    const r = await servico.comparar(consulta());
    expect(r.ocupacoes.every((o) => o.grauInstrucaoMaisComum === null)).toBe(true);
  });

  it('passa a janela de 12 meses para o banco', async () => {
    preparar([]);
    await servico.comparar(consulta());
    const [sql, params] = consultar.mock.calls[2];
    expect(sql).toMatch(/interval '12 months'/);
    expect(params).toEqual([2611606, [317210, 212405], '202609']);
  });

  it('recusa municipio com codigo do CAGED', async () => {
    consultar.mockResolvedValueOnce([]);
    await expect(servico.comparar(consulta({ municipio: 261160 }))).rejects.toThrow(/7 digitos/);
  });

  it('diz qual ocupacao nao existe', async () => {
    consultar
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([NOMES[0]]);
    await expect(servico.comparar(consulta())).rejects.toThrow(NotFoundException);
    consultar
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([NOMES[0]]);
    await expect(servico.comparar(consulta())).rejects.toThrow(/212405/);
  });
});

describe('CompararQuery', () => {
  const validar = async (query: Record<string, unknown>) => {
    const q = plainToInstance(CompararQuery, query);
    return { q, erros: await validate(q) };
  };

  it('aceita a lista separada por virgula', async () => {
    const { q, erros } = await validar({ ocupacoes: '317210, 212405', municipio: '2611606' });
    expect(erros).toHaveLength(0);
    expect(q.ocupacoes).toEqual([317210, 212405]);
    expect(q.municipio).toBe(2611606);
  });

  it('aceita o parametro repetido', async () => {
    const { q, erros } = await validar({ ocupacoes: ['317210', '212405'], municipio: '2611606' });
    expect(erros).toHaveLength(0);
    expect(q.ocupacoes).toEqual([317210, 212405]);
  });

  it('exige pelo menos 2 e no maximo 3 ocupacoes', async () => {
    expect((await validar({ ocupacoes: '317210', municipio: '1' })).erros).not.toHaveLength(0);
    expect(
      (await validar({ ocupacoes: '1,2,3,4', municipio: '1' })).erros,
    ).not.toHaveLength(0);
  });

  it('recusa ocupacao repetida ou que nao e numero', async () => {
    expect((await validar({ ocupacoes: '317210,317210', municipio: '1' })).erros).not.toHaveLength(0);
    expect((await validar({ ocupacoes: '317210,abc', municipio: '1' })).erros).not.toHaveLength(0);
  });
});
