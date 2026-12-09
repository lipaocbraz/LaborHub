import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { CompararQuery } from './comparar.dto';
import { CompararService } from './comparar.service';

describe('CompararService', () => {
  let servico: CompararService;
  let consultar: jest.Mock;
  const RECIFE = [{ cod_ibge: 2611606, nome: 'Recife', uf: 'PE' }];
  const lado = (cbo: number, over: Record<string, unknown> = {}) => ({
    cod_cbo: cbo, nome: `Ocup ${cbo}`, admissoes: 100, saldo: 5,
    salario_p25: '1500.00', salario_mediano: '2000.00', salario_p75: '2500.00', amostra: 100, ...over,
  });
  const q = (o: Partial<CompararQuery> = {}) =>
    Object.assign(new CompararQuery(), { municipio: 2611606, a: 1, b: 2, competencia: '202609', ...o });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [CompararService, { provide: BancoService, useValue: { consultar } }],
    }).compile();
    servico = mod.get(CompararService);
  });

  it('calcula a diferenca com as duas medianas', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([
      lado(1, { salario_mediano: '2000.00' }), lado(2, { salario_mediano: '2500.00' }),
    ]);
    expect((await servico.comparar(q())).diferencaMedianaPercentual).toBe(-20);
  });

  it('lado sem dado volta temDado=false e diferenca null, nunca 0', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([
      lado(1),
      lado(2, { admissoes: null, saldo: null, salario_p25: null, salario_mediano: null, salario_p75: null, amostra: null }),
    ]);
    const r = await servico.comparar(q());
    expect(r.b.temDado).toBe(false);
    expect(r.b.faixaSalarial).toBeNull();
    expect(r.b.admissoes).toBeNull();
    expect(r.diferencaMedianaPercentual).toBeNull();
  });

  it('marca amostra pequena e valorUnico', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([
      lado(1, { amostra: 8, salario_p25: '1810.60', salario_mediano: '1810.60', salario_p75: '1810.60' }), lado(2),
    ]);
    const r = await servico.comparar(q());
    expect(r.a.amostraPequena).toBe(true);
    expect(r.a.faixaSalarial?.valorUnico).toBe(true);
    expect(r.b.amostraPequena).toBe(false);
  });

  it('404 para municipio inexistente', async () => {
    consultar.mockResolvedValueOnce([]);
    await expect(servico.comparar(q())).rejects.toThrow(NotFoundException);
  });

  it('404 para CBO que nao existe', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([lado(1)]);
    await expect(servico.comparar(q())).rejects.toThrow(/2/);
  });

  it('sem competencia, usa a mais recente', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([{ competencia: '202610' }])
      .mockResolvedValueOnce([lado(1), lado(2)]);
    expect((await servico.comparar(q({ competencia: undefined }))).competencia).toBe('202610');
  });
});
