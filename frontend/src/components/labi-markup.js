// Marcacao do Labi, copiada do prototipo do Braz (carreirahub_funcional.html).
//
// Vai para o DOM como HTML cru, nao como JSX, de proposito: o codigo de voo
// dele procura os elementos por id (labi, labiSprite, labiStage, labiHit,
// labiImg, labiEyes, labiClose) e le data-clip/data-src de cada video. Se
// eu reescrevesse em JSX, qualquer atributo trocado quebraria o JS dele em
// silencio. Assim a marcacao e a mesma, caractere por caractere, com uma
// unica mudanca: os caminhos sao /labi/ porque no Vite os arquivos ficam
// em public/.
export const LABI_HTML = `<aside class="labi" id="labi" aria-label="Labi, mascote do LaborHub">
<div class="labi-sprite" id="labiSprite"><div class="labi-stage" id="labiStage">
<video data-clip="idle" data-src="/labi/labi-idle" muted loop playsinline preload="auto" aria-hidden="true" hidden></video>
<video data-clip="takeoff" data-src="/labi/labi-takeoff" muted playsinline preload="auto" aria-hidden="true" hidden></video>
<video data-clip="fly" data-src="/labi/labi-fly" muted loop playsinline preload="auto" aria-hidden="true" hidden></video>
<video data-clip="land" data-src="/labi/labi-land" muted playsinline preload="auto" aria-hidden="true" hidden></video>
<video data-clip="hop" data-src="/labi/labi-hop" muted playsinline preload="auto" aria-hidden="true" hidden></video>
<video data-clip="spin" data-src="/labi/labi-spin" muted playsinline preload="auto" aria-hidden="true" hidden></video>
<img id="labiImg" src="/labi/labi.png" alt="" hidden>
<div class="labi-eyes" id="labiEyes" aria-hidden="true"><div class="labi-eye"><i class="iris"></i><i class="pupil"></i><i class="ga"></i><i class="gb"></i></div><div class="labi-eye"><i class="iris"></i><i class="pupil"></i><i class="ga"></i><i class="gb"></i></div></div>
</div></div>
<div class="labi-hit" id="labiHit" role="button" tabindex="0" aria-pressed="false" aria-label="Labi, o mascote. Clique para ele voar até o cursor e clique de novo para soltá-lo. Perto do chão ele pousa; no alto ele fica voando." title="Clique: o Labi voa até o cursor. Clique de novo: perto do chão ele pousa, no alto ele fica voando."></div>
<button class="labi-close" id="labiClose" type="button" aria-label="Esconder o Labi" title="Esconder o Labi">&times;</button>
</aside>`
