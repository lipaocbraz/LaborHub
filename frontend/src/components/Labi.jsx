import { useEffect, useRef, useState } from 'react'
import { MessageCircle, RotateCcw, Send, X } from 'lucide-react'
import { carreiras } from '../data/mock'
import { AUTOR, PERGUNTAS, novaConversa, novaMensagem, saudacao } from '../data/labi'
import './Labi.css'

// Mentor de bolso (frente D, issues #29 a #32).
//
// A validacao disse "senti falta da UI do mentor de bolso", e era o pilar
// numero 1 do produto. Esta e a UI.
//
// O Labi responde com DADO REAL do CAGED e da RAIS, montado em data/labi.js.
// Nenhum modelo de linguagem e chamado: a equipe ainda nao decidiu se o
// mentor sera IA ou profissional de verdade (issue #28), e essa decisao muda
// o tamanho do trabalho de semanas para meses. O que da para fazer sem ela e
// o contrato da conversa e a tela, que servem aos dois casos.
//
// A coruja e a do Felipe, de assets/labi.
export default function Labi({ carreiraId = carreiras[0].id }) {
  const [aberto, setAberto] = useState(false)
  const [conversa, setConversa] = useState(() => novaConversa(carreiraId))
  const [digitando, setDigitando] = useState(false)
  const [respondidas, setRespondidas] = useState([])
  const fim = useRef(null)
  const painel = useRef(null)

  const mensagens = conversa.mensagens

  // Primeira abertura: o Labi se apresenta com o contexto da tela.
  useEffect(() => {
    if (aberto && mensagens.length === 0) {
      setConversa((c) => ({
        ...c,
        mensagens: [novaMensagem(AUTOR.LABI, saudacao(carreiraId))],
      }))
    }
  }, [aberto, mensagens.length, carreiraId])

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mensagens, digitando])

  // Outras telas pedem a conversa por evento, em vez de prop ou contexto.
  // O Labi mora no Layout e quem chama esta no conteudo: passar funcao por
  // prop exigiria enfiar o estado no Layout e descer por todas as paginas.
  useEffect(() => {
    const abrir = () => setAberto(true)
    window.addEventListener('labi:abrir', abrir)
    return () => window.removeEventListener('labi:abrir', abrir)
  }, [])

  // Escape fecha, como em qualquer dialogo.
  useEffect(() => {
    if (!aberto) return undefined
    const onKey = (e) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [aberto])

  const perguntar = (pergunta) => {
    const carreira =
      carreiras.find((c) => c.id === carreiraId) ?? carreiras[0]
    const { texto, fonte } = pergunta.responder(carreira)

    setConversa((c) => ({
      ...c,
      mensagens: [
        ...c.mensagens,
        novaMensagem(AUTOR.USUARIO, pergunta.rotulo),
      ],
    }))
    setRespondidas((r) => [...r, pergunta.id])
    setDigitando(true)

    // A pausa e so para a resposta nao aparecer antes da pergunta na tela.
    // Quando houver back-end, aqui entra a chamada de verdade.
    window.setTimeout(() => {
      setDigitando(false)
      setConversa((c) => ({
        ...c,
        mensagens: [...c.mensagens, novaMensagem(AUTOR.LABI, texto, fonte)],
      }))
    }, 550)
  }

  const reiniciar = () => {
    setRespondidas([])
    setConversa(novaConversa(carreiraId))
  }

  const restantes = PERGUNTAS.filter((p) => !respondidas.includes(p.id))

  return (
    <>
      {!aberto && (
        <button
          type="button"
          className="labi-botao"
          onClick={() => setAberto(true)}
          aria-label="Abrir conversa com o Labi, seu mentor de bolso"
        >
          <img src="/labi/labi.png" alt="" width="52" height="52" />
          <span className="labi-botao__texto">
            <strong>Labi</strong>
            <small>mentor de bolso</small>
          </span>
          <MessageCircle size={18} aria-hidden="true" />
        </button>
      )}

      {aberto && (
        <section
          className="labi-painel"
          ref={painel}
          role="dialog"
          aria-modal="false"
          aria-label="Conversa com o Labi"
        >
          <header className="labi-painel__topo">
            <video
              className="labi-painel__avatar"
              src="/labi/labi-idle.webm"
              poster="/labi/labi.png"
              autoPlay
              loop
              muted
              playsInline
              aria-hidden="true"
            />
            <div className="labi-painel__quem">
              <strong>Labi</strong>
              <small>responde com dado do Ministério do Trabalho</small>
            </div>
            <button
              type="button"
              className="labi-painel__acao"
              onClick={reiniciar}
              aria-label="Começar a conversa de novo"
              title="Começar de novo"
            >
              <RotateCcw size={17} />
            </button>
            <button
              type="button"
              className="labi-painel__acao"
              onClick={() => setAberto(false)}
              aria-label="Fechar a conversa"
              title="Fechar"
            >
              <X size={19} />
            </button>
          </header>

          <div className="labi-painel__conversa" aria-live="polite">
            {mensagens.map((m) => (
              <div
                key={m.id}
                className={`labi-msg labi-msg--${
                  m.autor === AUTOR.LABI ? 'labi' : 'usuario'
                }`}
              >
                <p>{m.texto}</p>
                {m.fonte && <cite>fonte: {m.fonte}</cite>}
              </div>
            ))}

            {digitando && (
              <div className="labi-msg labi-msg--labi labi-msg--digitando">
                <span />
                <span />
                <span />
              </div>
            )}

            <div ref={fim} />
          </div>

          <div className="labi-painel__sugestoes">
            {restantes.length > 0 ? (
              restantes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="labi-chip"
                  onClick={() => perguntar(p)}
                  disabled={digitando}
                >
                  {p.rotulo}
                </button>
              ))
            ) : (
              <p className="labi-painel__fim">
                Essas são todas as perguntas que eu sei responder com dado por
                enquanto.
              </p>
            )}
          </div>

          <form
            className="labi-painel__escrever"
            onSubmit={(e) => e.preventDefault()}
          >
            <input
              type="text"
              placeholder="Escrever para o Labi…"
              disabled
              aria-label="Escrever uma pergunta (ainda não disponível)"
            />
            <button type="submit" disabled aria-label="Enviar">
              <Send size={17} />
            </button>
          </form>

          <p className="labi-painel__aviso">
            Pergunta livre ainda não funciona: a equipe precisa decidir se o
            mentor será uma IA ou um profissional de verdade. As respostas
            acima são montadas com RAIS 2025 e Novo CAGED, não geradas.
          </p>
        </section>
      )}
    </>
  )
}
