import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { RegioesQuery } from './regioes.dto';
import { RegioesService } from './regioes.service';

describe('RegioesService', () => {
  let servico: RegioesService;
  let consultar: jest.Mock;
  const q = (o: Partial<RegioesQuery> = {}) => Object.assign(new RegioesQuery(), { competencia: '202609', ...o });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [RegioesService, { provide: BancoService, useValue: { consultar } }],
    }).compile();
    servico = mod.get(RegioesService);
  });

  it('agrupa UFs por regiao e soma os totais', async () => {
    consultar.mockResolvedValueOnce([
      { regiao: 'Nordeste', uf: 'PE', municipios: '185', admissoes: '100', saldo: '10' },
      { regiao: 'Nordeste', uf: 'BA', municipios: '417', admissoes: '50', saldo: '-5' },
      { regiao: 'Sul', uf: 'RS', municipios: '497', admissoes: '70', saldo: '7' },
    ]);
    const r = await servico.listar(q());
    expect(r.regioes).toHaveLength(2);
    expect(r.regioes![0].totais).toEqual({ admissoes: 150, saldo: 5 });
    expect(r.regioes![0].ufs[0].municipios).toBe(185);
  });

  it('UF sem dado fica com totais null, nao zero', async () => {
    consultar.mockResolvedValueOnce([
      { regiao: 'Norte', uf: 'AC', municipios: '22', admissoes: null, saldo: null },
    ]);
    const r = await servico.listar(q());
    expect(r.regioes![0].ufs[0].totais).toBeNull();
    expect(r.regioes![0].totais).toBeNull();
  });

  it('com uf, devolve municipios e preserva "sem dado"', async () => {
    consultar.mockResolvedValueOnce([
      { cod_ibge: 2611606, nome: 'Recife', admissoes: '2138', saldo: '296' },
      { cod_ibge: 2600054, nome: 'Abreu e Lima', admissoes: null, saldo: null },
    ]);
    const r = await servico.listar(q({ uf: 'PE' }));
    expect(r.municipios![0].totais).toEqual({ admissoes: 2138, saldo: 296 });
    expect(r.municipios![1].totais).toBeNull();
  });

  it('404 para UF inexistente', async () => {
    consultar.mockResolvedValueOnce([]);
    await expect(servico.listar(q({ uf: 'ZZ' }))).rejects.toThrow(NotFoundException);
  });
});
