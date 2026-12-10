// Entendimento por palavras-chave: o plano B do Labi.
//
// E a mesma regra de frontend/src/data/labiIntencao.js. Fica duplicada de
// proposito: o front usa a dele quando a API esta fora do ar, e o back usa
// esta quando nao ha chave de IA, quando o modelo falha ou quando a pessoa
// estoura o limite de perguntas. Se mudar uma, mude a outra.

/** As 5 perguntas que o Labi sabe responder com dado (frontend/src/data/labi.js). */
export const PERGUNTAS = {
  'quanto-ganha': 'Quanto se ganha nessa area (salario, faixa, mediana)',
  'nome-oficial': 'Como o governo chama essa profissao (nome oficial na CBO)',
  'tem-vaga': 'Se tem vaga / contratacao / emprego nessa area em Recife',
  'vale-sair': 'Se Recife paga bem comparado ao resto do Nordeste',
  estagio: 'Quanto paga um estagio',
} as const;

export type IdPergunta = keyof typeof PERGUNTAS;

/** As carreiras que o front conhece hoje (frontend/src/data/mock.js), por codigo CBO. */
export const CARREIRAS: Record<number, { nome: string; apelidos: string[] }> = {
  212405: {
    nome: 'Desenvolvedor de Software',
    apelidos: ['desenvolvedor de software', 'programador', 'dev', 'software', 'backend', 'back-end'],
  },
  262410: { nome: 'Designer (UX/UI, Grafico)', apelidos: ['designer', 'design', 'ux', 'ui'] },
  212430: { nome: 'QA / Analista de Testes', apelidos: ['qa', 'tester', 'testes', 'analista de testes'] },
  212305: { nome: 'Dados / Banco de Dados', apelidos: ['dados', 'banco de dados', 'dba', 'analista de dados'] },
  317105: { nome: 'Desenvolvedor Web / Front-end', apelidos: ['front-end', 'frontend', 'front end', 'web'] },
  253405: { nome: 'Social Media', apelidos: ['social media', 'redes sociais'] },
};

export const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

// A ORDEM importa: a primeira regra que bater ganha.
const REGRAS: { id: IdPergunta; palavras: string[] }[] = [
  { id: 'estagio', palavras: ['estagio', 'estagiario', 'bolsa'] },
  {
    id: 'nome-oficial',
    palavras: ['nome oficial', 'cbo', 'governo chama', 'como se chama', 'classificacao', 'nome da profissao'],
  },
  {
    id: 'vale-sair',
    palavras: ['nordeste', 'regiao', 'outras cidades', 'outra cidade', 'comparado', 'vale sair', 'sair de recife', 'mudar de cidade'],
  },
  { id: 'tem-vaga', palavras: ['vaga', 'emprego', 'contrat', 'admiss', 'oportunidade', 'mercado'] },
  { id: 'quanto-ganha', palavras: ['ganha', 'salario', 'paga', 'remunera', 'quanto recebe', 'renda'] },
];

// Palavra curta precisa bater inteira: "ui" nao pode bater em "construir".
const contem = (texto: string, palavra: string) => {
  if (palavra.includes(' ') || palavra.length > 4) return texto.includes(palavra);
  return new RegExp(`(^|[^a-z0-9])${palavra}([^a-z0-9]|$)`).test(texto);
};

export const perguntaPorPalavras = (texto: string): IdPergunta | null => {
  const t = normalizar(texto);
  return REGRAS.find((r) => r.palavras.some((p) => contem(t, p)))?.id ?? null;
};

export const carreiraPorPalavras = (texto: string): number | null => {
  const t = normalizar(texto);
  const pares = Object.entries(CARREIRAS)
    .flatMap(([id, c]) => c.apelidos.map((a) => [Number(id), a] as const))
    .sort((a, b) => b[1].length - a[1].length);
  return pares.find(([, apelido]) => contem(t, apelido))?.[0] ?? null;
};
