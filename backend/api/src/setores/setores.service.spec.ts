import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { SetoresQuery } from './setores.dto';
import { SetoresService } from './setores.service';

describe('SetoresService', () => {
  let servico: SetoresService;
  let consultar: jest.Mock;
  const q = (o: Partial<SetoresQuery> = {}) =>
    Object.assign(new SetoresQuery(), { competencia: '202610', amostraMinima: 30, ocupacoes: 5, ...o });
  const SECOES = [
    { setor: 'Agro', nome: 'Agricultura' },
    { setor: 'Energia', nome: 'Industrias Extrativas' },
    { setor: 'Industria', nome: 'Industrias de Transformacao' },
    { setor: 'Energia', nome: 'Eletricidade e Gas' },
    { setor: 'TI', nome: 'Informacao e Comunicacao' },
  ];
  const linha = (o = {}) => ({
    setor: 'TI', admissoes: '29725', saldo: '-7383', cidades: '2057',
    salario_entrada: '5628.77', admissoes_com_salario: '15332',
    ocupacoes: [{ cod_cbo: 212405, nome: 'Analista de Desenvolvimento de Sistemas', admissoes: '4930' }],
    ...o,
  });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [SetoresService, { provide: BancoService, useValue: { consultar } }],
    }).compile();
    servico = mod.get(SetoresService);
  });

  it('converte NUMERIC em number e junta as secoes de cada setor', async () => {
    consultar.mockResolvedValueOnce(SECOES).mockResolvedValueOnce([linha()]);
    const r = await servico.listar(q());
    const ti = r.setores[0];
    expect(ti).toEqual({
      setor: 'TI', secoes: ['Informacao e Comunicacao'], admissoes: 29725, saldo: -7383, cidades: 2057,
      salarioEntrada: 5628.77, admissoesComSalario: 15332,
      ocupacoes: [{ codigoCbo: 212405, nome: 'Analista de Desenvolvimento de Sistemas', admissoes: 4930 }],
    });
    expect(r.setores.find((s) => s.setor === 'Energia')?.secoes)
      .toEqual(['Industrias Extrativas', 'Eletricidade e Gas']);
    expect(r.metodologia.aviso).toContain('nao e lista de empresas');
  });

  it('sempre devolve os 4 setores; quem nao contratou vem zerado, sem salario', async () => {
    consultar.mockResolvedValueOnce(SECOES).mockResolvedValueOnce([linha()]);
    const r = await servico.listar(q({ uf: 'AC' }));
    expect(r.setores.map((s) => s.setor)).toEqual(['TI', 'Agro', 'Energia', 'Industria']);
    expect(r.setores[1]).toMatchObject({ admissoes: 0, saldo: 0, salarioEntrada: null, ocupacoes: [] });
    expect(r.uf).toBe('AC');
  });

  it('ordena pelo que mais contratou', async () => {
    consultar.mockResolvedValueOnce(SECOES).mockResolvedValueOnce([
      linha(), linha({ setor: 'Industria', admissoes: '260052' }), linha({ setor: 'Agro', admissoes: '82211' }),
    ]);
    const r = await servico.listar(q());
    expect(r.setores.map((s) => s.setor)).toEqual(['Industria', 'Agro', 'TI', 'Energia']);
  });

  it('salario null (nenhuma amostra passa do corte) continua null, sem virar 0', async () => {
    consultar.mockResolvedValueOnce(SECOES)
      .mockResolvedValueOnce([linha({ salario_entrada: null, admissoes_com_salario: null })]);
    const r = await servico.listar(q());
    expect(r.setores[0]).toMatchObject({ salarioEntrada: null, admissoesComSalario: 0 });
  });

  it('passa os parametros certos para o SQL', async () => {
    consultar.mockResolvedValueOnce(SECOES).mockResolvedValueOnce([]);
    await servico.listar(q({ uf: 'PE', amostraMinima: 50, ocupacoes: 3 }));
    expect(consultar.mock.calls[1][1]).toEqual(['202610', 'PE', 50, 3]);
  });

  it('sem competencia, usa a mais recente', async () => {
    consultar.mockResolvedValueOnce([{ competencia: '202610' }])
      .mockResolvedValueOnce(SECOES).mockResolvedValueOnce([]);
    const r = await servico.listar(q({ competencia: undefined }));
    expect(r.competencia).toBe('202610');
    expect(consultar.mock.calls[2][1]).toEqual(['202610', null, 30, 5]);
  });
});
