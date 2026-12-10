import { useEffect, useRef, useState } from 'react'
import { MessageCircle, RotateCcw, Send, X } from 'lucide-react'
import { carreiras } from '../data/mock'
import { AUTOR, PERGUNTAS, novaConversa, novaMensagem, saudacao } from '../data/labi'
import { entenderCarreira, entenderPergunta } from '../data/labiIntencao'
import { entenderPerguntaDoLabi } from '../api/mercado'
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
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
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

  // Mostra a pergunta da pessoa e, depois de uma pausa, a resposta do Labi.
  // A pausa e so para a resposta nao aparecer antes da pergunta na tela.
  const responderNaTela = (textoUsuario, resposta) => {
    setConversa((c) => ({
      ...c,
      mensagens: [...c.mensagens, novaMensagem(AUTOR.USUARIO, textoUsuario)],
    }))
    setDigitando(true)
    window.setTimeout(() => {
      setDigitando(false)
      setConversa((c) => ({
        ...c,
        mensagens: [
          ...c.mensagens,
          novaMensagem(AUTOR.LABI, resposta.texto, resposta.fonte),
        ],
      }))
    }, 550)
  }

  // `textoUsuario` e o que aparece no balao da pessoa: o rotulo do botao,
  // ou a frase que ela digitou. `idCarreira` permite responder sobre uma
  // carreira citada na frase, em vez da que esta na tela.
  const perguntar = (pergunta, textoUsuario = pergunta.rotulo, idCarreira = carreiraId) => {
    const carreira =
      carreiras.find((c) => c.id === idCarreira) ?? carreiras[0]
    setRespondidas((r) => (r.includes(pergunta.id) ? r : [...r, pergunta.id]))
    responderNaTela(textoUsuario, pergunta.responder(carreira))
  }

  // Pergunta livre (issue #31): descobre qual das perguntas com dado a
  // pessoa quis fazer. Primeiro pergunta a API (que usa IA quando tem chave);
  // se a API estiver fora do ar, entende aqui mesmo por palavras-chave.
  // Se nao reconhecer, diz que nao sabe em vez de chutar.
  const enviar = async (e) => {
    e.preventDefault()
    const frase = texto.trim()
    if (!frase || digitando || pensando) return
    setTexto('')

    setPensando(true)
    const api = await entenderPerguntaDoLabi(frase)
    setPensando(false)
    const entendido = api.ok
      ? api.dado
      : { pergunta: entenderPergunta(frase), carreira: entenderCarreira(frase) }

    const pergunta = PERGUNTAS.find((p) => p.id === entendido.pergunta)
    if (pergunta) {
      perguntar(pergunta, frase, entendido.carreira ?? carreiraId)
      return
    }
    setRespondidas([]) // volta a mostrar todas as sugestoes abaixo
    responderNaTela(frase, {
      texto:
        'Essa eu ainda não sei responder com dado, e prefiro não chutar.\n\n' +
        'Por enquanto eu sei falar de salário, vagas, estágio, o nome ' +
        'oficial da profissão e como Recife paga comparado ao Nordeste. ' +
        'Escolhe uma das sugestões aqui embaixo ou pergunta de outro jeito.',
      fonte: null,
    })
  }

  const reiniciar = () => {
    setRespondidas([])
    setConversa(novaConversa(carreiraId))
  }

  const restantes = PERGUNTAS.filter((p) => !respondidas.includes(p.id))

  return (
    <>
      {/* A pilha "Labi / mentor de bolso" saiu daqui. Agora que o Labi do
          Braz voa pela tela, a pilha era uma segunda coruja parada no canto:
          duas do mesmo mascote, uma viva e uma foto. A conversa passa a abrir
          pelo proprio Labi (um toque) e pelo botao da tela de Salarios, as
          duas por labi:abrir. */}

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

            {(digitando || pensando) && (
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

          <form className="labi-painel__escrever" onSubmit={enviar}>
            <input
              type="text"
              placeholder="Ex.: quanto ganha um designer?"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={300}
              aria-label="Escrever uma pergunta para o Labi"
            />
            <button
              type="submit"
              disabled={!texto.trim() || digitando || pensando}
              aria-label="Enviar"
            >
              <Send size={17} />
            </button>
          </form>

          <p className="labi-painel__aviso">
            O Labi entende a sua pergunta e responde só com dado da RAIS 2025
            e do Novo CAGED, nunca com número inventado. Em breve: conversa
            com profissionais da área.
          </p>
        </section>
      )}
    </>
  )
}
