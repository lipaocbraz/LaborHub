import { useEffect, useState } from 'react'
import { faixasSalariais } from '../api/mercado'
import { carreiras } from '../data/mock'

// Recife. Hoje o unico municipio das telas; quando houver seletor de cidade,
// vira parametro.
const RECIFE = 2611606

const NIVEL_DA_API = { junior: 'Júnior', pleno: 'Pleno', senior: 'Sênior' }

// A API fala 'junior' e a tela fala 'Júnior'. A traducao mora aqui, num lugar
// so, em vez de espalhar capitalizacao pelos componentes.
function traduzir(resposta, carreira) {
  const faixas = (resposta.niveis ?? [])
    .map((n) => ({
      nivel: NIVEL_DA_API[n.nivel] ?? n.nivel,
      min: n.minimo,
      mediana: n.mediana,
      max: n.maximo,
      amostra: n.amostra,
    }))
    // Nivel sem amostra nenhuma nao vai para a tela: barra de altura zero
    // parece faixa que existe e vale zero.
    .filter((f) => f.amostra > 0)
  return { ...carreira, faixas, cboOficial: resposta.nome ?? carreira.cboOficial }
}

// Busca as faixas da API e cai no dado local se ela nao responder.
//
// O retorno diz de onde veio: 'api' ou 'local'. A tela usa isso para avisar a
// pessoa, em vez de mostrar numero velho como se fosse fresco.
export function useFaixas(carreiraId) {
  const local = carreiras.find((c) => c.id === carreiraId) ?? carreiras[0]
  const [estado, setEstado] = useState({ carregando: true, fonte: 'local', carreira: local })

  useEffect(() => {
    let vivo = true
    setEstado({ carregando: true, fonte: 'local', carreira: local })

    faixasSalariais(carreiraId, RECIFE).then((r) => {
      // A pessoa pode ter trocado de carreira enquanto a resposta vinha; sem
      // esta guarda, a resposta antiga sobrescreveria a nova.
      if (!vivo) return
      if (r.ok && r.dado?.niveis?.length) {
        setEstado({ carregando: false, fonte: 'api', carreira: traduzir(r.dado, local) })
      } else {
        setEstado({ carregando: false, fonte: 'local', carreira: local, erro: r.erro })
      }
    })

    return () => { vivo = false }
  }, [carreiraId])

  return estado
}
