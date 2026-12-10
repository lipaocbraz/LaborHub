import { useEffect, useState } from 'react'
import { panoramaRegioes } from '../api/mercado'

export function usePanorama(ocupacao) {
  const [estado, setEstado] = useState({ carregando: true, dado: null, erro: null })

  useEffect(() => {
    let vivo = true
    setEstado((e) => ({ ...e, carregando: true }))

    panoramaRegioes(ocupacao).then((r) => {
      if (!vivo) return
      setEstado({
        carregando: false,
        dado: r.ok ? r.dado : null,
        erro: r.ok ? null : r.erro,
      })
    })

    return () => { vivo = false }
  }, [ocupacao])

  return estado
}
