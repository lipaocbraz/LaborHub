import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { BuscaQuery } from './busca.dto';
import { BuscaService } from './busca.service';

describe('BuscaService', () => {
  let servico: BuscaService;
  let consultar: jest.Mock;

  const consulta = (over: Partial<BuscaQuery> = {}) =>
    Object.assign(new BuscaQuery(), { termo: 'dev', limite: 10, ...over });

  beforeEach(async () => {
    consultar = jest.fn();
    const mod = await Test.createTestingModule({
      providers: [
        BuscaService,
        { provide: BancoService, useValue: { consultar } },
      ],
    }).compile();
    servico = mod.get(BuscaService);
  });

  it('normaliza acento e caixa antes de consultar', async () => {
    consultar.mockResolvedValue([]);
    await servico.buscar(consulta({ termo: 'Análise de SISTEMAS' }));
    const [, params] = consultar.mock.calls[0];
    expect(params[0]).toBe('%analise de sistemas%');
  });

  it('marca correspondencia aproximada', async () => {
    // "Cientista de Dados" nao existe na CBO: cai em DBA, que e outra
    // profissao. A tela TEM de avisar, senao o produto mente.
    consultar.mockResolvedValue([
      {
        cod_cbo: 212305,
        nome: 'Administrador de Banco de Dados',
        apelido: 'Cientista de Dados',
        exato: false,
        admissoes: 4,
        salario_mediano: '2881.00',
        amostra: 4,
      },
    ]);

    const r = await servico.buscar(
      consulta({ termo: 'cientista de dados', municipio: 2611606 }),
    );
    expect(r.resultados[0].correspondenciaExata).toBe(false);
    expect(r.resultados[0].casouPor).toBe('Cientista de Dados');
    expect(r.resultados[0].nomeOficial).toBe('Administrador de Banco de Dados');
  });

  it('acerto no nome oficial vem como exato, sem apelido', async () => {
    consultar.mockResolvedValue([
      {
        cod_cbo: 223505, nome: 'Enfermeiro', apelido: null, exato: true,
        admissoes: 85, salario_mediano: '3300.00', amostra: 85,
      },
    ]);
    const r = await servico.buscar(consulta({ termo: 'enfermeiro' }));
    expect(r.resultados[0].correspondenciaExata).toBe(true);
    expect(r.resultados[0].casouPor).toBeNull();
  });

  it('nao repete o mesmo CBO que casou por varios apelidos', async () => {
    // "UX Designer", "UI Designer" e "Designer de Interface" apontam todos
    // para 262410. O resultado nao pode aparecer tres vezes.
    const linha = (apelido: string) => ({
      cod_cbo: 262410,
      nome: 'Desenhista Industrial Grafico (Designer Grafico)',
      apelido, exato: false, admissoes: 19,
      salario_mediano: '2500.00', amostra: 19,
    });
    consultar.mockResolvedValue([
      linha('UX Designer'), linha('UI Designer'), linha('Designer de Interface'),
    ]);
    const r = await servico.buscar(consulta({ termo: 'designer' }));
    expect(r.resultados).toHaveLength(1);
  });

  it('omite mercado quando a busca nao informa municipio', async () => {
    consultar.mockResolvedValue([
      {
        cod_cbo: 212405, nome: 'Analista de Desenvolvimento de Sistemas',
        apelido: 'Dev', exato: true, admissoes: 226,
        salario_mediano: '3200.00', amostra: 226,
      },
    ]);
    const r = await servico.buscar(consulta({ termo: 'dev' }));
    expect(r.resultados[0].mercado).toBeNull();
  });

  it('converte NUMERIC de string para numero', async () => {
    consultar.mockResolvedValue([
      {
        cod_cbo: 212405, nome: 'Analista de Desenvolvimento de Sistemas',
        apelido: 'Dev', exato: true, admissoes: 226,
        salario_mediano: '3200.00', amostra: 226,
      },
    ]);
    const r = await servico.buscar(consulta({ termo: 'dev', municipio: 2611606 }));
    expect(r.resultados[0].mercado!.salarioMediano).toBe(3200);
  });

  it('sempre devolve o aviso sobre as ocupacoes que nao existem', async () => {
    consultar.mockResolvedValue([]);
    const r = await servico.buscar(consulta());
    expect(r.aviso).toMatch(/UX/);
    expect(r.aviso).toMatch(/nao existem na CBO/);
  });

  it('lista vazia nao quebra', async () => {
    consultar.mockResolvedValue([]);
    const r = await servico.buscar(consulta({ termo: 'xyzabc' }));
    expect(r.resultados).toEqual([]);
  });
});
