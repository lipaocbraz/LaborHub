import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EntenderBody } from './labi.dto';
import { LabiService, validarSaida } from './labi.service';
import { carreiraPorPalavras, perguntaPorPalavras } from './palavras-chave';

/** O modelo e simulado: o teste roda no CI sem chave e sem internet. */
describe('LabiService', () => {
  const fetchOriginal = global.fetch;
  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  const criar = (env: Record<string, string> = {}) =>
    new LabiService(new ConfigService(env));

  /** Faz o "modelo" responder `texto`. */
  const modeloResponde = (texto: string, status = 200) => {
    const mock = jest.fn().mockResolvedValue({
      ok: status === 200,
      status,
      json: async () => ({ content: [{ type: 'text', text: texto }] }),
    });
    global.fetch = mock as unknown as typeof fetch;
    return mock;
  };

  describe('sem chave de IA', () => {
    it('entende por palavras-chave e nao chama modelo nenhum', async () => {
      const mock = modeloResponde('{}');
      const r = await criar().entender('quanto ganha um designer?', '1.1.1.1');
      expect(r).toEqual({ pergunta: 'quanto-ganha', carreira: 262410, origem: 'palavras-chave' });
      expect(mock).not.toHaveBeenCalled();
    });

    it('devolve null quando nao sabe, em vez de chutar', async () => {
      const r = await criar().entender('qual a capital da franca?', '1.1.1.1');
      expect(r.pergunta).toBeNull();
    });
  });

  describe('com chave de IA', () => {
    const env = { LABI_ANTHROPIC_API_KEY: 'teste' };

    it('usa o que o modelo entendeu', async () => {
      modeloResponde('{"pergunta": "vale-sair", "carreira": 212405}');
      const r = await criar(env).entender('compensa ficar em recife sendo programador?', '1.1.1.1');
      expect(r).toEqual({ pergunta: 'vale-sair', carreira: 212405, origem: 'ia' });
    });

    it('cai nas palavras-chave se o modelo der erro', async () => {
      modeloResponde('', 529);
      const r = await criar(env).entender('tem vaga de qa?', '1.1.1.1');
      expect(r).toEqual({ pergunta: 'tem-vaga', carreira: 212430, origem: 'palavras-chave' });
    });

    it('cai nas palavras-chave se a rede falhar', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('sem rede')) as unknown as typeof fetch;
      const r = await criar(env).entender('quanto paga estagio?', '1.1.1.1');
      expect(r.origem).toBe('palavras-chave');
      expect(r.pergunta).toBe('estagio');
    });

    it('para de usar a IA depois do limite por hora, sem dar erro', async () => {
      const mock = modeloResponde('{"pergunta": "quanto-ganha", "carreira": null}');
      const servico = criar({ ...env, LABI_LIMITE_POR_HORA: '2' });
      await servico.entender('salario?', 'mesma-pessoa');
      await servico.entender('salario?', 'mesma-pessoa');
      const terceira = await servico.entender('salario?', 'mesma-pessoa');
      expect(mock).toHaveBeenCalledTimes(2);
      expect(terceira.origem).toBe('palavras-chave');

      // Outra pessoa tem o proprio limite.
      const outra = await servico.entender('salario?', 'outra-pessoa');
      expect(outra.origem).toBe('ia');
    });
  });

  describe('validarSaida (o que o modelo pode devolver)', () => {
    it('aceita JSON valido da lista', () => {
      expect(validarSaida('{"pergunta":"estagio","carreira":null}')).toEqual({ pergunta: 'estagio', carreira: null });
    });

    it('ignora texto em volta do JSON', () => {
      expect(validarSaida('Claro! {"pergunta":"tem-vaga","carreira":262410}')).toEqual({
        pergunta: 'tem-vaga',
        carreira: 262410,
      });
    });

    it('troca por null o que nao esta na lista', () => {
      expect(validarSaida('{"pergunta":"invente-um-numero","carreira":999999}')).toEqual({
        pergunta: null,
        carreira: null,
      });
    });

    it('devolve null se nem for JSON', () => {
      expect(validarSaida('o salario e R$ 10.000')).toBeNull();
    });
  });

  describe('palavras-chave', () => {
    it.each([
      ['quanto paga um estágio?', 'estagio'],
      ['como o governo chama essa profissão', 'nome-oficial'],
      ['recife paga bem comparado ao nordeste?', 'vale-sair'],
      ['Qual o SALÁRIO', 'quanto-ganha'],
      ['quero construir uma carreira', null],
    ])('%s -> %s', (frase, esperado) => {
      expect(perguntaPorPalavras(frase)).toBe(esperado);
    });

    it('"ui" nao bate dentro de "construir"', () => {
      expect(carreiraPorPalavras('quero construir algo')).toBeNull();
    });
  });

  describe('EntenderBody', () => {
    it('recusa texto vazio e texto gigante', async () => {
      const vazio = await validate(plainToInstance(EntenderBody, { texto: '' }));
      const grande = await validate(plainToInstance(EntenderBody, { texto: 'a'.repeat(301) }));
      expect(vazio.length).toBeGreaterThan(0);
      expect(grande.length).toBeGreaterThan(0);
    });
  });
});
