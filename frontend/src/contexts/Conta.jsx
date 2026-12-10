import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../api/conta'

const ContaContexto = createContext(null)

const RENOVAR_A_CADA = 13 * 60 * 1000

let renovacaoEmVoo = null

function renovarUmaVezSo(token) {
  if (!renovacaoEmVoo) {
    renovacaoEmVoo = api.renovar(token).finally(() => { renovacaoEmVoo = null })
  }
  return renovacaoEmVoo
}

export function ProvedorDeConta({ children }) {
  const [pessoa, setPessoa] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const relogio = useRef(null)
  const jaRestaurou = useRef(false)

  const encerrarLocal = useCallback(() => {
    clearInterval(relogio.current)
    api.guardarAcesso(null)
    api.guardarRenovacao(null)
    setPessoa(null)
  }, [])

  const agendarRenovacao = useCallback(() => {
    clearInterval(relogio.current)
    relogio.current = setInterval(async () => {
      const guardado = api.lerRenovacao()
      if (!guardado) return encerrarLocal()
      const r = await renovarUmaVezSo(guardado)
      if (r.ok) {
        api.guardarAcesso(r.dado.acesso)
        api.guardarRenovacao(r.dado.renovacao)
      } else {
        encerrarLocal()
      }
    }, RENOVAR_A_CADA)
  }, [encerrarLocal])

  const aplicar = useCallback(async (credenciais) => {
    api.guardarAcesso(credenciais.acesso)
    api.guardarRenovacao(credenciais.renovacao)
    agendarRenovacao()
    const p = await api.verPerfil()
    if (p.ok) setPessoa(p.dado)
    return p.ok
  }, [agendarRenovacao])

  useEffect(() => {
    if (jaRestaurou.current) return
    jaRestaurou.current = true

    const guardado = api.lerRenovacao()
    if (!guardado) { setCarregando(false); return }

    renovarUmaVezSo(guardado).then(async (r) => {
      if (r.ok) await aplicar(r.dado)
      else encerrarLocal()
      setCarregando(false)
    })
  }, [aplicar, encerrarLocal])

  useEffect(() => () => clearInterval(relogio.current), [])

  const valor = useMemo(() => ({
    pessoa,
    carregando,
    entrou: !!pessoa,

    async entrar(email, senha) {
      const r = await api.entrar(email, senha)
      if (!r.ok) return r
      await aplicar(r.dado)
      return { ok: true }
    },

    async cadastrar(email, senha, nome) {
      const r = await api.cadastrar(email, senha, nome)
      if (!r.ok) return r
      await aplicar(r.dado)
      return { ok: true }
    },

    async sair() {
      const guardado = api.lerRenovacao()
      if (guardado) await api.sair(guardado)
      encerrarLocal()
    },

    async recarregarPerfil() {
      const p = await api.verPerfil()
      if (p.ok) setPessoa(p.dado)
      return p
    },
  }), [pessoa, carregando, aplicar, encerrarLocal])

  return <ContaContexto.Provider value={valor}>{children}</ContaContexto.Provider>
}

export function useConta() {
  const c = useContext(ContaContexto)
  if (!c) throw new Error('useConta precisa estar dentro de ProvedorDeConta')
  return c
}
