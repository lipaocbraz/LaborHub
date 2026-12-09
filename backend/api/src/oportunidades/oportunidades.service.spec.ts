import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { OportunidadesQuery } from './oportunidades.dto';
import { OportunidadesService } from './oportunidades.service';

describe('OportunidadesService', () => {
  let servico: OportunidadesService;
  let consultar: jest.Mock;
  const RECIFE = [{ cod_ibge: 2611606, nome: 'Recife', uf: 'PE' }];
  const q = (o: Partial<OportunidadesQuery> = {}) =>
    Object.assign(new OportunidadesQuery(), {
      municipio: 2611606, competencia: '202609', amostraMinima: 30, percentilVolume: 0.5, limite: 10, ...o,
    });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [OportunidadesService, { provide: BancoService, useValue: { consultar } }],
    }).compile();
    servico = mod.get(OportunidadesService);
  });

  it('converte NUMERIC string em number e expoe amostra e criterios', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([{
      cod_cbo: 3, nome: 'X', cod_secao: 'J', admissoes: 40, saldo: 20,
      salario_mediano: '5000.00', mediana_municipio: '2500.00', amostra: 40, pct_volume: '0.1666', total: '1',
    }]);
    const r = await servico.listar(q());
    expect(r.total).toBe(1);
    expect(r.oportunidades[0]).toMatchObject({ salarioMediano: 5000, medianaDoMunicipio: 2500, amostra: 40, percentilVolume: 0.17 });
    expect((r.metodologia.criterios as string[]).join(' ')).toContain('amostra >= 30');
  });

  it('nada passou nos criterios: lista vazia e total 0, sem erro', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([]);
    const r = await servico.listar(q());
    expect(r.total).toBe(0);
    expect(r.oportunidades).toEqual([]);
  });

  it('passa os parametros certos para o SQL', async () => {
    consultar.mockResolvedValueOnce(RECIFE).mockResolvedValueOnce([]);
    await servico.listar(q({ amostraMinima: 50, percentilVolume: 0.3, limite: 5 }));
    expect(consultar.mock.calls[1][1]).toEqual([2611606, '202609', 50, 0.3, 5]);
  });

  it('404 para municipio inexistente', async () => {
    consultar.mockResolvedValueOnce([]);
    await expect(servico.listar(q())).rejects.toThrow(NotFoundException);
  });
});
