import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogIn, TriangleAlert } from 'lucide-react'
import Layout from '../components/Layout'
import { useConta } from '../contexts/Conta'
import './Conta.css'

export default function Entrar() {
  const { entrar } = useConta()
  const navegar = useNavigate()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function aoEnviar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const r = await entrar(email, senha)
    setEnviando(false)
    if (r.ok) navegar('/perfil')
    else setErro(r.erro)
  }

  return (
    <Layout>
      <section className="conta container">
        <div className="conta__cartao card">
          <h1>Entrar</h1>
          <p className="conta__sub">Acompanhe sua carreira com dado oficial.</p>

          <form onSubmit={aoEnviar} noValidate>
            <label className="campo">
              <span>Email</span>
              <input
                type="email" value={email} required autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="campo">
              <span>Senha</span>
              <input
                type="password" value={senha} required autoComplete="current-password"
                onChange={(e) => setSenha(e.target.value)}
              />
            </label>

            {erro && (
              <p className="conta__erro" role="alert" aria-live="assertive">
                <TriangleAlert size={16} aria-hidden="true" /> {erro}
              </p>
            )}

            <button className="btn btn--primary conta__enviar" disabled={enviando}>
              {enviando ? 'Entrando…' : <>Entrar <LogIn size={18} /></>}
            </button>
          </form>

          <p className="conta__rodape">
            Ainda não tem conta? <Link to="/cadastrar">Criar uma</Link>
          </p>
        </div>
      </section>
    </Layout>
  )
}
