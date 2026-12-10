import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TriangleAlert, UserPlus } from 'lucide-react'
import Layout from '../components/Layout'
import { useConta } from '../contexts/Conta'
import './Conta.css'

const MINIMO_SENHA = 12

export default function Cadastrar() {
  const { cadastrar } = useConta()
  const navegar = useNavigate()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const curta = senha.length > 0 && senha.length < MINIMO_SENHA

  async function aoEnviar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const r = await cadastrar(email, senha, nome)
    setEnviando(false)
    if (r.ok) navegar('/perfil')
    else setErro(r.erro)
  }

  return (
    <Layout>
      <section className="conta container">
        <div className="conta__cartao card">
          <h1>Criar conta</h1>
          <p className="conta__sub">Leva um minuto. Pedimos só o necessário.</p>

          <form onSubmit={aoEnviar} noValidate>
            <label className="campo">
              <span>Nome</span>
              <input
                type="text" value={nome} required autoComplete="name"
                onChange={(e) => setNome(e.target.value)}
              />
            </label>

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
                type="password" value={senha} required autoComplete="new-password"
                minLength={MINIMO_SENHA}
                onChange={(e) => setSenha(e.target.value)}
              />
              <small className={curta ? 'campo__dica campo__dica--alerta' : 'campo__dica'}>
                {curta
                  ? `Faltam ${MINIMO_SENHA - senha.length} caracteres.`
                  : `Ao menos ${MINIMO_SENHA} caracteres. Uma frase funciona bem.`}
              </small>
            </label>

            {erro && (
              <p className="conta__erro" role="alert" aria-live="assertive">
                <TriangleAlert size={16} aria-hidden="true" /> {erro}
              </p>
            )}

            <button className="btn btn--primary conta__enviar" disabled={enviando || curta}>
              {enviando ? 'Criando…' : <>Criar conta <UserPlus size={18} /></>}
            </button>
          </form>

          <p className="conta__rodape">
            Já tem conta? <Link to="/entrar">Entrar</Link>
          </p>

          <p className="conta__privacidade">
            Guardamos seu nome, email e o que você preencher no perfil. A senha
            fica só como hash, nunca em texto. Você pode baixar tudo que
            guardamos ou apagar sua conta a qualquer momento, na tela de perfil.
          </p>
        </div>
      </section>
    </Layout>
  )
}
