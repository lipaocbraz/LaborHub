import { useEffect, useState } from 'react'
import { Check, Download, LogOut, TriangleAlert, Trash2 } from 'lucide-react'
import Layout from '../components/Layout'
import { useConta } from '../contexts/Conta'
import { baixarMeusDados, excluirConta, salvarPerfil, verPerfil } from '../api/conta'
import { carreiras } from '../data/mock'
import './Conta.css'
import './Perfil.css'

const NIVEIS = ['junior', 'pleno', 'senior']

export default function Perfil() {
  const { pessoa, sair, recarregarPerfil } = useConta()
  const [codCbo, setCodCbo] = useState('')
  const [nivel, setNivel] = useState('')
  const [resumo, setResumo] = useState('')
  const [erro, setErro] = useState('')
  const [salvo, setSalvo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  useEffect(() => {
    verPerfil().then((r) => {
      if (!r.ok) return setErro(r.erro)
      setCodCbo(r.dado?.codCbo ? String(r.dado.codCbo) : '')
      setNivel(r.dado?.nivel ?? '')
      setResumo(r.dado?.resumo ?? '')
    })
  }, [])

  async function aoSalvar(e) {
    e.preventDefault()
    setErro('')
    setSalvo(false)
    setEnviando(true)
    const r = await salvarPerfil({
      codCbo: codCbo ? Number(codCbo) : undefined,
      nivel: nivel || undefined,
      resumo: resumo || undefined,
    })
    setEnviando(false)
    if (!r.ok) return setErro(r.erro)
    setSalvo(true)
    await recarregarPerfil()
  }

  async function aoBaixar() {
    setErro('')
    const r = await baixarMeusDados()
    if (!r.ok) return setErro(r.erro)
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(r.dado, null, 2)], { type: 'application/json' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'meus-dados-laborhub.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function aoExcluir() {
    setErro('')
    const r = await excluirConta()
    if (!r.ok) return setErro(r.erro)
    await sair()
  }

  return (
    <Layout>
      <section className="conta container">
        <div className="conta__cartao card">
          <h1>Olá, {pessoa?.nome ?? 'você'}</h1>
          <p className="conta__sub">
            O que você preenche aqui decide quais números o LaborHub mostra para você.
          </p>

          <form onSubmit={aoSalvar} noValidate>
            <label className="campo">
              <span>Sua área</span>
              <select value={codCbo} onChange={(e) => setCodCbo(e.target.value)}>
                <option value="">Escolher depois</option>
                {carreiras.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </label>

            <label className="campo">
              <span>Seu nível</span>
              <select value={nivel} onChange={(e) => setNivel(e.target.value)}>
                <option value="">Escolher depois</option>
                {NIVEIS.map((n) => (
                  <option key={n} value={n}>{n[0].toUpperCase() + n.slice(1)}</option>
                ))}
              </select>
            </label>

            <label className="campo">
              <span>Resumo</span>
              <textarea
                value={resumo} maxLength={600}
                placeholder="Em uma frase, o que você faz e o que procura."
                onChange={(e) => setResumo(e.target.value)}
              />
              <small className="campo__dica">{resumo.length} de 600</small>
            </label>

            {erro && (
              <p className="conta__erro" role="alert" aria-live="assertive">
                <TriangleAlert size={16} aria-hidden="true" /> {erro}
              </p>
            )}

            {salvo && !erro && (
              <p className="conta__aviso" role="status" aria-live="polite">
                <Check size={16} aria-hidden="true" /> Perfil salvo.
              </p>
            )}

            <button className="btn btn--primary conta__enviar" disabled={enviando}>
              {enviando ? 'Salvando…' : 'Salvar perfil'}
            </button>
          </form>

          <div className="lgpd">
            <h2>Seus dados</h2>
            <p>
              Guardamos seu nome, seu email e o que você preencheu acima. A senha
              fica só como hash, nunca em texto. Você pode levar tudo embora ou
              apagar sua conta quando quiser.
            </p>

            <div className="lgpd__acoes">
              <button type="button" className="btn btn--ghost" onClick={aoBaixar}>
                <Download size={16} /> Baixar meus dados
              </button>
              <button type="button" className="btn btn--perigo" onClick={() => setConfirmando(true)}>
                <Trash2 size={16} /> Excluir conta
              </button>
            </div>

            {confirmando && (
              <div className="lgpd__confirmar" role="alertdialog" aria-label="Confirmar exclusão">
                <p>
                  Isso apaga seu perfil, suas candidaturas e suas notificações, e
                  encerra suas sessões. Não tem como desfazer.
                </p>
                <div className="lgpd__acoes">
                  <button type="button" className="btn btn--perigo" onClick={aoExcluir}>
                    Excluir mesmo assim
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => setConfirmando(false)}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          <p className="conta__rodape">
            <button type="button" className="btn btn--ghost" onClick={sair}>
              <LogOut size={16} /> Sair da conta
            </button>
          </p>
        </div>
      </section>
    </Layout>
  )
}
