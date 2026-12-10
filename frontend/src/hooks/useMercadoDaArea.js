import { useEffect, useState } from 'react'
import { faixasSalariais } from '../api/mercado'

const RECIFE = 2611606

const CBO_POR_AREA = {
  Design: 262410,
  Tecnologia: 212405,
  Dados: 212305,
  QA: 212430,
  'Front-end': 317105,
  'Social Media': 253405,
}

const NIVEL_NA_API = {
  'Estágio': 'estagiario',
  'Estagio': 'estagiario',
  'Júnior': 'junior',
  'Junior': 'junior',
  'Pleno': 'pleno',
  'Sênior': 'senior',
  'Senior': 'senior',
}

export function cboDaArea(area) {
  return CBO_POR_AREA[area]
}

export function nivelDaApi(nivel) {
  return NIVEL_NA_API[nivel]
}

export function useMercadoDasAreas(areas) {
  const [porCbo, setPorCbo] = useState({})
  const chave = [...new Set(areas)].sort().join(',')

  useEffect(() => {
    let vivo = true
    const cbos = [...new Set(areas.map(cboDaArea).filter(Boolean))]
    if (!cbos.length) return

    Promise.all(cbos.map((cbo) =>
      faixasSalariais(cbo, RECIFE).then((r) => [cbo, r.ok ? r.dado : null]),
    )).then((pares) => {
      if (!vivo) return
      setPorCbo(Object.fromEntries(pares))
    })

    return () => { vivo = false }
  }, [chave])

  return porCbo
}

export function referenciaDoCargo(dadoDaOcupacao, nivel) {
  if (!dadoDaOcupacao) return null

  const alvo = nivelDaApi(nivel)
  if (!alvo) return null

  if (dadoDaOcupacao.niveisSemDado?.includes(alvo)) {
    return { semDado: true, nivel: alvo, ano: dadoDaOcupacao.ano }
  }

  const faixa = dadoDaOcupacao.niveis?.find((n) => n.nivel === alvo)
  if (!faixa) return null

  return {
    semDado: false,
    mediana: faixa.mediana,
    amostra: faixa.amostra,
    ano: dadoDaOcupacao.ano,
    municipio: dadoDaOcupacao.municipio?.nome,
  }
}
