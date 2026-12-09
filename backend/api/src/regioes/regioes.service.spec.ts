import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BancoService } from '../banco/banco.service';
import { OcupacoesService } from '../ocupacoes/ocupacoes.service';
import { SubirNivelQuery } from './regioes.dto';
import { RegioesService } from './regioes.service';

/** Banco simulado, como em ocupacoes.service.spec.ts: roda no CI sem docker. */
describe('RegioesService', () => {
  let servico: RegioesService;
  let consultar: jest.Mock;
  let competenciaMaisRecente: jest.Mock;

  const OLINDA = {
    cod_ibge: 2609600,
    nome: 'Olinda',
    microrregiao: 'Recife',
    mesorregiao: 'Metropolitana de Recife',
    uf: 'PE',
    regiao: 'Nordeste',
  };
  const ANALISTA = [{ cod_cbo: 317210, nome: 'Analista de Desenvolvimento de Sistemas' }];

  /** Linha agregada com um valor por nivel, no formato que o SQL devolve. */
  const niveis = (
    v: Partial<Record<string, [amostra: number, salario: number | null]>>,
  ) => {
    const linha: Record<string, string | null> = {};
    for (const n of ['municipio', 'microrregiao', 'mesorregiao', 'uf', 'regiao', 'brasil']) {
      const [amostra, salario] = v[n] ?? [0, null];
      linha[`${n}_amostra`] = String(amostra);
      linha[`${n}_admissoes`] = String(amostra);
      linha[`${n}_saldo`] = '1';
      linha[`${n}_salario`] = salario === null ? null : String(salario);
    }
    return linha;
  };

  const consulta = (q: Partial<SubirNivelQuery> = {}) =>
    Object.assign(new SubirNivelQuery(), { amostraMinima: 30, ...q });

  beforeEach(async () => {
    consultar = jest.fn();
    competenciaMaisRecente = jest.fn().mockResolvedValue('202609');
    const mod = await Test.createTestingModule({
      providers: [
        RegioesService,
        { provide: BancoService, useValue: { consultar } },
        { provide: OcupacoesService, useValue: { competenciaMaisRecente } },
      ],
    }).compile();
    servico = mod.get(RegioesService);
  });

  describe('mapa', () => {
    it('agrupa as UFs dentro das regioes e soma os totais', async () => {
      consultar.mockResolvedValueOnce([
        { regiao: 'Nordeste', uf: 'BA', admissoes: '100', saldo: '10' },
        { regiao: 'Nordeste', uf: 'PE', admissoes: '50', saldo: '-5' },
        { regiao: 'Sul', uf: 'PR', admissoes: '70', saldo: '7' },
      ]);

      const r = await servico.mapa({});
      expect(r.competencia).toBe('202609');
      expect(r.ocupacao).toBeNull();
      expect(r.regioes).toHaveLength(2);

      const ne = r.regioes.find((x) => x.nome === 'Nordeste')!;
      expect(ne.admissoes).toBe(150);
      expect(ne.saldo).toBe(5);
      expect(ne.ufs.map((u) => u.uf)).toEqual(['BA', 'PE']);
    });

    it('filtra por ocupacao quando vem na query', async () => {
      consultar
        .mockResolvedValueOnce(ANALISTA)
        .mockResolvedValueOnce([]);

      const r = await servico.mapa({ ocupacao: 317210 });
      expect(r.ocupacao).toEqual({
        codigoCbo: 317210,
        nome: 'Analista de Desenvolvimento de Sistemas',
      });
      const [, params] = consultar.mock.calls[1];
      expect(params).toEqual(['202609', 317210]);
    });

    it('recusa ocupacao que nao existe', async () => {
      consultar.mockResolvedValueOnce([]);
      await expect(servico.mapa({ ocupacao: 999999 })).rejects.toThrow(NotFoundException);
    });
  });

  describe('hierarquia', () => {
    it('devolve o municipio com tudo acima dele', async () => {
      consultar.mockResolvedValueOnce([OLINDA]);
      const h = await servico.hierarquia(2609600);
      expect(h).toEqual({
        codigoIbge: 2609600,
        nome: 'Olinda',
        microrregiao: 'Recife',
        mesorregiao: 'Metropolitana de Recife',
        uf: 'PE',
        regiao: 'Nordeste',
      });
    });

    it('explica a armadilha quando recebem o codigo do CAGED', async () => {
      consultar.mockResolvedValueOnce([]);
      await expect(servico.hierarquia(260960)).rejects.toThrow(/7 digitos/);
    });
  });

  describe('comConfianca', () => {
    type Municipio = Omit<typeof OLINDA, 'microrregiao' | 'mesorregiao'> & {
      microrregiao: string | null;
      mesorregiao: string | null;
    };
    const preparar = (linha: Record<string, string | null>, municipio: Municipio = OLINDA) =>
      consultar
        .mockResolvedValueOnce([municipio])
        .mockResolvedValueOnce(ANALISTA)
        .mockResolvedValueOnce([linha]);

    it('fica no municipio quando a amostra basta', async () => {
      preparar(niveis({ municipio: [45, 3000], brasil: [9000, 3500] }));

      const r = await servico.comConfianca(2609600, 317210, consulta());
      expect(r.escolhido?.nivel).toBe('municipio');
      expect(r.escolhido?.nome).toBe('Olinda');
      expect(r.subiuDeNivel).toBe(false);
    });

    it('sobe para a microrregiao quando o municipio tem pouca gente', async () => {
      // O caso da issue #18: Olinda com amostra pequena.
      preparar(
        niveis({
          municipio: [8, 2800],
          microrregiao: [120, 3150.456],
          brasil: [9000, 3500],
        }),
      );

      const r = await servico.comConfianca(2609600, 317210, consulta());
      expect(r.subiuDeNivel).toBe(true);
      expect(r.escolhido?.nivel).toBe('microrregiao');
      expect(r.escolhido?.nome).toBe('Recife');
      expect(r.escolhido?.salarioMediano).toBe(3150.46);
      expect(r.niveis.map((n) => n.nivel)).toEqual([
        'municipio', 'microrregiao', 'mesorregiao', 'uf', 'regiao', 'brasil',
      ]);
    });

    it('pula microrregiao e mesorregiao se a hierarquia nao foi carregada', async () => {
      // Banco antigo, antes do 002_hierarquia_municipio.sql: colunas null.
      preparar(
        niveis({ municipio: [5, 2800], microrregiao: [500, 3000], uf: [300, 3100] }),
        { ...OLINDA, microrregiao: null, mesorregiao: null },
      );

      const r = await servico.comConfianca(2609600, 317210, consulta());
      const micro = r.niveis.find((n) => n.nivel === 'microrregiao')!;
      expect(micro.nome).toBeNull();
      expect(micro.suficiente).toBe(false);
      expect(r.escolhido?.nivel).toBe('uf');
    });

    it('nao considera suficiente um nivel sem salario', async () => {
      preparar(niveis({ municipio: [50, null], uf: [60, 2500] }));
      const r = await servico.comConfianca(2609600, 317210, consulta());
      expect(r.escolhido?.nivel).toBe('uf');
    });

    it('devolve escolhido null quando nem o Brasil basta', async () => {
      preparar(niveis({ brasil: [10, 4000] }));
      const r = await servico.comConfianca(2609600, 317210, consulta({ amostraMinima: 30 }));
      expect(r.escolhido).toBeNull();
      expect(r.subiuDeNivel).toBe(false);
    });

    it('respeita a amostraMinima pedida', async () => {
      preparar(niveis({ municipio: [8, 2800], brasil: [9000, 3500] }));
      const r = await servico.comConfianca(2609600, 317210, consulta({ amostraMinima: 5 }));
      expect(r.escolhido?.nivel).toBe('municipio');
    });

    it('filtra micro e mesorregiao junto com a UF', async () => {
      // Nomes de microrregiao se repetem entre estados.
      preparar(niveis({ municipio: [45, 3000] }));
      await servico.comConfianca(2609600, 317210, consulta());

      const [sql, params] = consultar.mock.calls[2];
      expect(sql).toMatch(/m\.uf = \$4 AND m\.microrregiao = \$5/);
      expect(sql).toMatch(/m\.uf = \$4 AND m\.mesorregiao = \$6/);
      expect(params).toEqual([
        '202609', 317210, 2609600, 'PE', 'Recife', 'Metropolitana de Recife', 'Nordeste',
      ]);
    });

    it('avisa na metodologia que o salario acima do municipio e aproximado', async () => {
      preparar(niveis({ municipio: [45, 3000] }));
      const r = await servico.comConfianca(2609600, 317210, consulta());
      expect(r.metodologia.observacao).toMatch(/aproximacao/);
    });
  });
});
