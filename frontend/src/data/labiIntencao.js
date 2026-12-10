// Entende a pergunta DIGITADA para o Labi (frente D, issue #31, degrau 1).
//
// Decisao da equipe na #28 (09/12): o Labi segue como IA restrita, e
// profissionais reais ficam para as proximas versoes.
//
// Este arquivo NAO responde nada. Ele so descobre qual das perguntas de
// data/labi.js a pessoa quis fazer (e, se ela citou, de qual carreira).
// Quem monta a resposta continua sendo a funcao `responder` de cada pergunta,
// com dado real e fonte. Assim o Labi nunca inventa numero.
//
// Hoje a descoberta e por palavras-chave. Se der tempo, um modelo de
// linguagem pode substituir `entenderPergunta` mantendo a mesma saida
// (o id de uma pergunta ou null), sem mexer no resto.

// Tira acento e deixa minusculo: "Salário" e "salario" viram a mesma coisa.
export const normalizar = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

// A ORDEM importa: a primeira regra que bater ganha.
// "quanto paga um estagio" tem "paga" (salario) e "estagio"; estagio vem
// antes porque e a resposta certa para essa frase.
const REGRAS = [
  { id: 'estagio', palavras: ['estagio', 'estagiario', 'bolsa'] },
  {
    id: 'nome-oficial',
    palavras: ['nome oficial', 'cbo', 'governo chama', 'como se chama', 'classificacao', 'nome da profissao'],
  },
  {
    id: 'vale-sair',
    palavras: ['nordeste', 'regiao', 'outras cidades', 'outra cidade', 'comparado', 'vale sair', 'sair de recife', 'mudar de cidade'],
  },
  {
    id: 'tem-vaga',
    palavras: ['vaga', 'emprego', 'contrat', 'admiss', 'oportunidade', 'mercado'],
  },
  {
    id: 'quanto-ganha',
    palavras: ['ganha', 'salario', 'paga', 'remunera', 'quanto recebe', 'renda'],
  },
]

// Apelidos de cada carreira do mock.js (pelo id CBO).
// Se a pessoa citar uma delas, a resposta usa essa carreira em vez da que
// esta na tela.
const APELIDOS = {
  212405: ['desenvolvedor de software', 'programador', 'dev', 'software', 'backend', 'back-end'],
  262410: ['designer', 'design', 'ux', 'ui'],
  212430: ['qa', 'tester', 'testes', 'analista de testes'],
  212305: ['dados', 'banco de dados', 'dba', 'analista de dados'],
  317105: ['front-end', 'frontend', 'front end', 'web'],
  253405: ['social media', 'redes sociais'],
}

// Procura a palavra inteira: "ui" nao pode bater dentro de "construir".
const contem = (texto, palavra) => {
  if (palavra.includes(' ') || palavra.length > 4) return texto.includes(palavra)
  return new RegExp(`(^|[^a-z0-9])${palavra}([^a-z0-9]|$)`).test(texto)
}

/** Devolve o id da pergunta que a pessoa quis fazer, ou null. */
export const entenderPergunta = (texto) => {
  const t = normalizar(texto)
  const regra = REGRAS.find((r) => r.palavras.some((p) => contem(t, p)))
  return regra ? regra.id : null
}

/** Devolve o id da carreira citada no texto, ou null se nao citou nenhuma. */
export const entenderCarreira = (texto) => {
  const t = normalizar(texto)
  // Apelidos mais longos primeiro: "desenvolvedor web" deve bater em web
  // (front-end) antes de "desenvolvedor" generico.
  const pares = Object.entries(APELIDOS)
    .flatMap(([id, nomes]) => nomes.map((n) => [Number(id), n]))
    .sort((a, b) => b[1].length - a[1].length)
  const achado = pares.find(([, nome]) => contem(t, nome))
  return achado ? achado[0] : null
}
