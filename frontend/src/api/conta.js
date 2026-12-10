const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api'
const LIMITE_MS = 10000

let acessoEmMemoria = null

export const guardarAcesso = (t) => { acessoEmMemoria = t }
export const lerAcesso = () => acessoEmMemoria

export function guardarRenovacao(t) {
  try { t ? localStorage.setItem('labor.renovacao', t) : localStorage.removeItem('labor.renovacao') }
  catch { /* vazio */ }
}

export function lerRenovacao() {
  try { return localStorage.getItem('labor.renovacao') } catch { return null }
}

async function chamar(caminho, { metodo = 'GET', corpo, comToken = false } = {}) {
  const corta = new AbortController()
  const relogio = setTimeout(() => corta.abort(), LIMITE_MS)
  try {
    const cabecalhos = {}
    if (corpo) cabecalhos['Content-Type'] = 'application/json'
    if (comToken && acessoEmMemoria) cabecalhos.Authorization = `Bearer ${acessoEmMemoria}`

    const r = await fetch(`${BASE}${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: corta.signal,
    })

    if (r.status === 204) return { ok: true, dado: null }

    const dado = await r.json().catch(() => null)
    if (r.ok) return { ok: true, dado }

    const mensagem = dado?.message
    return {
      ok: false,
      status: r.status,
      erro: Array.isArray(mensagem) ? mensagem.join('. ') : (mensagem ?? 'não foi possível concluir'),
    }
  } catch (e) {
    return {
      ok: false,
      erro: e.name === 'AbortError' ? 'a conexão demorou demais' : 'não foi possível falar com o servidor',
    }
  } finally {
    clearTimeout(relogio)
  }
}

export const cadastrar = (email, senha, nome) =>
  chamar('/auth/cadastrar', { metodo: 'POST', corpo: { email, senha, nome } })

export const entrar = (email, senha) =>
  chamar('/auth/entrar', { metodo: 'POST', corpo: { email, senha } })

export const renovar = (renovacao) =>
  chamar('/auth/renovar', { metodo: 'POST', corpo: { renovacao } })

export const sair = (renovacao) =>
  chamar('/auth/sair', { metodo: 'POST', corpo: { renovacao } })

export const verPerfil = () => chamar('/perfil', { comToken: true })

export const salvarPerfil = (dados) =>
  chamar('/perfil', { metodo: 'PUT', corpo: dados, comToken: true })

export const baixarMeusDados = () => chamar('/meus-dados', { comToken: true })

export const excluirConta = () => chamar('/minha-conta', { metodo: 'DELETE', comToken: true })
