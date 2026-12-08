import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { ListarOcupacoesQuery } from './ocupacoes.dto';
import { OcupacoesService } from './ocupacoes.service';

/**
 * Testes com o banco simulado. Nao sobem Postgres de proposito: assim rodam
 * no CI sem docker. Teste de integracao com banco de verdade e outra coisa.
 */
describe('OcupacoesService', () => {
  let servico: OcupacoesService;
  let consultar: jest.Mock;

  const RECIFE = [{ cod_ibge: 2611606, nome: 'Recife', uf: 'PE' }];

  const linha = (over: Record<string, unknown> = {}) => ({
    cod_cbo: 317210,
    nome: 'Analista de Desenvolvimento de Sistemas',
    cod_secao: 'J',
    admissoes: 226,
    saldo: 12,
    salario_p25: '2215.00',
    salario_mediano: '3200.00',
    salario_p75: '6000.00',
    amostra: 226,
    total: '112',
    ...over,
  });

  const consulta = (q: Partial<ListarOcupacoesQuery> = {}) =>
    Object.assign(new ListarOcupacoesQuery(), {
      municipio: 2611606,
      amostraMinima: 30,
      incluirDesativadas: false,
      ordenarPor: 'admissoes',
      limite: 50,
      deslocamento: 0,
      ...q,
    });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [
        OcupacoesService,
        { provide: BancoService, useValue: { consultar } },
      ],
    }).compile();
    servico = mod.get(OcupacoesService);
  });

  it('usa a competencia mais recente quando nao vem na query', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([linha()]);

    const r = await servico.listar(consulta());
    expect(r.competencia).toBe('202609');
  });

  it('explica a armadilha quando recebem o codigo do CAGED', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce([]); // 6 digitos nao existe em dim_municipio

    await expect(
      servico.listar(consulta({ municipio: 261160 })),
    ).rejects.toThrow(/codigo IBGE de 7 digitos/);
  });

  it('avisa quando nao ha competencia carregada', async () => {
    consultar.mockResolvedValueOnce([{ competencia: null }]);
    await expect(servico.competenciaMaisRecente()).rejects.toThrow(
      NotFoundException,
    );
  });

  it('converte NUMERIC de string para numero', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([linha()]);

    const { faixaSalarial } = (await servico.listar(consulta())).ocupacoes[0];
    expect(faixaSalarial.mediana).toBe(3200);
    expect(typeof faixaSalarial.mediana).toBe('number');
  });

  it('marca valorUnico quando o piso de convencao achata a faixa', async () => {
    // Caso real: Servente de Obras em Recife, 1.704 admissoes, todas a
    // R$ 1.810,60. Em 11% das ocupacoes a "faixa" e um valor so, e a tela
    // nao pode desenhar uma barra de minimo a maximo.
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([
        linha({
          cod_cbo: 717020,
          nome: 'Servente de Obras',
          salario_p25: '1810.60',
          salario_mediano: '1810.60',
          salario_p75: '1810.60',
        }),
      ]);

    const { faixaSalarial } = (await servico.listar(consulta())).ocupacoes[0];
    expect(faixaSalarial.valorUnico).toBe(true);
    expect(faixaSalarial.minimo).toBe(faixaSalarial.maximo);
  });

  it('nao marca valorUnico quando existe faixa de verdade', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([linha()]);

    const { faixaSalarial } = (await servico.listar(consulta())).ocupacoes[0];
    expect(faixaSalarial.valorUnico).toBe(false);
  });

  it('aguenta ocupacao sem salario nenhum', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([
        linha({ salario_p25: null, salario_mediano: null, salario_p75: null }),
      ]);

    const { faixaSalarial } = (await servico.listar(consulta())).ocupacoes[0];
    expect(faixaSalarial.mediana).toBeNull();
    expect(faixaSalarial.valorUnico).toBe(false);
  });

  it('sempre devolve a amostra e a metodologia', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([linha()]);

    const r = await servico.listar(consulta());
    expect(r.ocupacoes[0].amostra).toBe(226);
    // O produto promete honestidade: a tela precisa poder dizer de onde veio
    // o numero e o que a fonte nao cobre.
    expect(r.metodologia.fonte).toMatch(/CAGED/);
    expect(r.metodologia.observacao).toMatch(/formal/);
  });

  it('esconde CBO desativado por padrao', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([linha()]);

    await servico.listar(consulta());
    const [, params] = consultar.mock.calls[2];
    expect(params).toContain(false); // incluirDesativadas
  });

  it('devolve lista vazia sem quebrar', async () => {
    consultar
      .mockResolvedValueOnce([{ competencia: '202609' }])
      .mockResolvedValueOnce(RECIFE)
      .mockResolvedValueOnce([]);

    const r = await servico.listar(consulta());
    expect(r.total).toBe(0);
    expect(r.ocupacoes).toEqual([]);
  });
});
