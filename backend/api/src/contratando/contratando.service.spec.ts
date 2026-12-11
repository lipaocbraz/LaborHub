import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { ContratandoQuery } from './contratando.dto';
import { ContratandoService } from './contratando.service';

describe('ContratandoService', () => {
  let servico: ContratandoService;
  let consultar: jest.Mock;
  const DEV = [{ cod_cbo: 212405, nome: 'Analista de Desenvolvimento de Sistemas' }];
  const q = (o: Partial<ContratandoQuery> = {}) =>
    Object.assign(new ContratandoQuery(), {
      ocupacao: 212405, competencia: '202610', amostraMinima: 30, limite: 8, ...o,
    });
  const linha = (o = {}) => ({
    cod_ibge: 3550308, nome: 'Sao Paulo', uf: 'SP', admissoes: 1734, saldo: -43,
    salario_mediano: '8628.30', amostra: 1734,
    total_admissoes: '5436', total_saldo: '71', total_cidades: '487', ...o,
  });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [ContratandoService, { provide: BancoService, useValue: { consultar } }],
    }).compile();
    servico = mod.get(ContratandoService);
  });

  it('converte NUMERIC em number e devolve os totais do recorte inteiro', async () => {
    consultar.mockResolvedValueOnce(DEV).mockResolvedValueOnce([linha()]);
    const r = await servico.listar(q());
    expect(r.total).toEqual({ admissoes: 5436, saldo: 71, cidades: 487 });
    expect(r.cidades[0]).toMatchObject({ nome: 'Sao Paulo', admissoes: 1734, saldo: -43, salarioMediano: 8628.3 });
    expect(r.uf).toBeNull();
    expect(r.metodologia.aviso).toContain('nao e lista de vagas');
  });

  it('salario null (amostra pequena) continua null, sem virar 0', async () => {
    consultar.mockResolvedValueOnce(DEV).mockResolvedValueOnce([linha({ salario_mediano: null, amostra: 3 })]);
    const r = await servico.listar(q());
    expect(r.cidades[0].salarioMediano).toBeNull();
    expect(r.cidades[0].amostra).toBe(3);
  });

  it('nenhuma cidade no recorte: lista vazia e totais zerados, sem erro', async () => {
    consultar.mockResolvedValueOnce(DEV).mockResolvedValueOnce([]);
    const r = await servico.listar(q({ uf: 'AC' }));
    expect(r.cidades).toEqual([]);
    expect(r.total).toEqual({ admissoes: 0, saldo: 0, cidades: 0 });
    expect(r.uf).toBe('AC');
  });

  it('passa os parametros certos para o SQL', async () => {
    consultar.mockResolvedValueOnce(DEV).mockResolvedValueOnce([]);
    await servico.listar(q({ uf: 'PE', amostraMinima: 50, limite: 5 }));
    expect(consultar.mock.calls[1][1]).toEqual(['202610', 212405, 'PE', 50, 5]);
  });

  it('sem competencia, usa a mais recente', async () => {
    consultar
      .mockResolvedValueOnce(DEV)
      .mockResolvedValueOnce([{ competencia: '202610' }])
      .mockResolvedValueOnce([]);
    const r = await servico.listar(q({ competencia: undefined }));
    expect(r.competencia).toBe('202610');
    expect(consultar.mock.calls[2][1][0]).toBe('202610');
  });

  it('404 para ocupacao inexistente', async () => {
    consultar.mockResolvedValueOnce([]);
    await expect(servico.listar(q({ ocupacao: 999999 }))).rejects.toThrow(NotFoundException);
  });
});
