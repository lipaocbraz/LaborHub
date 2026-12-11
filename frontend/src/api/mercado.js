// Cliente da API de mercado.
//
// Regra desta camada: ela NUNCA lanca. Devolve sempre
// { ok, dado, erro }, e quem chama decide o que mostrar.
//
// Isso e de proposito. O front precisa continuar funcionando com a API fora
// do ar: ele e publicado separado do backend, e numa apresentacao a API pode
// simplesmente nao estar de pe. Uma tela em branco porque o fetch estourou
// seria pior do que o dado local que ja tinhamos.

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api'

// Sem isto, uma API lenta trava a tela em "carregando" para sempre.
const LIMITE_MS = 8000

async function buscar(caminho, opcoes = {}) {
  const corta = new AbortController()
  const relogio = setTimeout(() => corta.abort(), LIMITE_MS)
  try {
    const resposta = await fetch(`${BASE}${caminho}`, { ...opcoes, signal: corta.signal })
    if (!resposta.ok) {
      return { ok: false, erro: `a API respondeu ${resposta.status}` }
    }
    return { ok: true, dado: await resposta.json() }
  } catch (e) {
    // Aborto, rede fora, API fora, JSON quebrado: tudo cai aqui e vira a
    // mesma coisa para quem chama, que nao tem o que fazer de diferente.
    return { ok: false, erro: e.name === 'AbortError' ? 'a API demorou demais' : 'a API não respondeu' }
  } finally {
    clearTimeout(relogio)
  }
}

export function faixasSalariais(ocupacao, municipio) {
  return buscar(`/salarios/faixas?municipio=${municipio}&ocupacao=${ocupacao}`)
}

export function compararOcupacoes(ocupacoes, municipio) {
  return buscar(`/comparar?municipio=${municipio}&ocupacoes=${ocupacoes.join(',')}`)
}

export function saude() {
  return buscar('/saude')
}

// Labi (issue #31): a API diz QUAL pergunta com dado a pessoa fez.
// A resposta em si continua sendo montada no front, em data/labi.js.
export function entenderPerguntaDoLabi(texto) {
  return buscar('/labi/entender', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ texto }),
  })
}

export function panoramaRegioes(ocupacao) {
  const q = ocupacao ? `?ocupacao=${ocupacao}` : ''
  return buscar(`/regioes${q}`)
}

// "Onde estao contratando" (Propostas): cidades que mais contrataram a
// ocupacao no mes. Sem uf, o Brasil inteiro.
export function ondeContratam(ocupacao, uf) {
  const q = uf ? `&uf=${uf}` : ''
  return buscar(`/contratando?ocupacao=${ocupacao}${q}`)
}

// "Setores" (Empresas): contratacoes do mes nos 4 setores do produto.
// Sem uf, o Brasil inteiro.
export function setoresDoMercado(uf) {
  return buscar(`/setores${uf ? `?uf=${uf}` : ''}`)
}
