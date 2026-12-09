import { useEffect, useRef } from 'react'
import { LABI_HTML } from './labi-markup'
import './LabiVoo.css'

// O Labi que voa — o mascote que o Braz desenhou e animou.
//
// Feedback dele: "o labi nao esta flutuante". Estava: position: fixed, parado
// no canto. O que faltava era voar. Ele fez seis animacoes (idle, takeoff,
// fly, land, hop, spin), rastreamento de olhos quadro a quadro e ate pouso em
// cima dos cards da pagina.
//
// ESTE COMPONENTE NAO REESCREVE NADA DISSO.
//
// O codigo de voo e o do prototipo dele, em public/labi/labi-voo.js, byte por
// byte. Sao 179 linhas de fisica, deteccao de codec e dados de animacao dos
// olhos; traduzir para React seria reescrever o trabalho dele com chance alta
// de quebrar algo em silencio. O componente so monta a marcacao que o script
// espera e carrega o script uma vez.
//
// O preco de embrulhar em vez de portar: o script e uma IIFE que prende
// listeners em document e window e roda um requestAnimationFrame para sempre.
// Como o Labi vive no Layout e o Layout nunca desmonta enquanto a pessoa
// navega, isso nao vaza na pratica. Se um dia precisar desmontar de verdade,
// ai sim o script precisa ganhar um retorno de limpeza.
export default function LabiVoo() {
  const montado = useRef(false)

  useEffect(() => {
    // StrictMode roda o efeito duas vezes em desenvolvimento. Sem esta
    // guarda, dois scripts rodariam sobre o mesmo DOM e o Labi ficaria com
    // dois lacos de animacao brigando pela mesma posicao.
    if (montado.current) return undefined
    montado.current = true

    const script = document.createElement('script')
    script.src = '/labi/labi-voo.js'
    script.async = false
    document.body.appendChild(script)

    // Um toque rapido abre a conversa; segurar faz o Labi voar.
    //
    // O codigo do Braz decola no pointerdown, entao nao da para saber ainda
    // se foi toque ou segurada. A saida e segurar o pointerdown por um
    // instante: se a pessoa soltar antes, foi toque e abre o chat; se
    // continuar pressionando ou arrastar, repassa o evento para o codigo
    // dele e o voo acontece normalmente.
    //
    // Fica aqui, na fase de captura, em vez de dentro do labi-voo.js, para
    // o arquivo dele continuar sendo o arquivo dele.
    const ESPERA = 180
    const ARRASTOU = 6
    let relogio = null
    let inicio = null
    let repassando = false

    const hit = document.getElementById('labiHit')

    const soltarParaOVoo = () => {
      if (!inicio) return
      clearTimeout(relogio)
      relogio = null
      repassando = true
      hit.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, cancelable: true, clientX: inicio.x, clientY: inicio.y,
        pointerId: inicio.pointerId, pointerType: inicio.pointerType,
      }))
      repassando = false
      inicio = null
    }

    const aoApertar = (e) => {
      if (repassando) return
      e.stopImmediatePropagation()
      e.preventDefault()
      inicio = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType, t: Date.now() }
      relogio = setTimeout(soltarParaOVoo, ESPERA)
    }

    const aoMover = (e) => {
      if (!inicio) return
      if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > ARRASTOU) soltarParaOVoo()
    }

    const aoSoltar = () => {
      if (!inicio) return
      clearTimeout(relogio)
      relogio = null
      const rapido = Date.now() - inicio.t < ESPERA
      inicio = null
      if (rapido) window.dispatchEvent(new CustomEvent('labi:abrir'))
    }

    hit.addEventListener('pointerdown', aoApertar, true)
    document.addEventListener('pointermove', aoMover, true)
    document.addEventListener('pointerup', aoSoltar, true)
    document.addEventListener('pointercancel', aoSoltar, true)
    return undefined
  }, [])

  return (
    <div
      className="labi-raiz"
      // A marcacao e do proprio projeto, nao vem de fora: e uma constante do
      // codigo, nao entrada de usuario. Vai como HTML cru porque o script do
      // Braz procura os elementos por id e le data-clip/data-src dos videos.
      dangerouslySetInnerHTML={{ __html: LABI_HTML }}
    />
  )
}
