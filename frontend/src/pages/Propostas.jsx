import { useMemo, useState } from 'react'
import { AlignLeft, Bookmark, BriefcaseBusiness, EyeOff, MapPin } from 'lucide-react'
import Layout from '../components/Layout'
import CompanyLogo from '../components/CompanyLogo'
import OndeContratam from '../components/OndeContratam'
import { propostas } from '../data/mock'
import { cboDaArea, referenciaDoCargo, useMercadoDasAreas } from '../hooks/useMercadoDaArea'
import './Propostas.css'

// Tudo que aparece nos filtros sai do proprio dado. Antes as modalidades
// vinham escritas na mao, com as contagens "Remoto (20)", "Hibrido (16)" e
// "Presencial (13)": 49 propostas, quando existem 3. A tela se desmentia
// sozinha, do mesmo jeito que "120 empresas" na tela de Empresas.
const tipos = [...new Set(propostas.map((p) => p.nivel))]

const modalidades = ['Remoto', 'Híbrido', 'Presencial']
  .map((id) => ({ id, quantas: propostas.filter((p) => p.local.startsWith(id)).length }))
  .filter((m) => m.quantas > 0)

const areas = [...new Set(propostas.map((p) => p.area))].sort()

function toggle(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

export default function Propostas() {
  const mercado = useMercadoDasAreas(propostas.map((p) => p.area))
  const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
  const [tipoSel, setTipoSel] = useState([])
  const [modSel, setModSel] = useState([])
  const [area, setArea] = useState('')
  const [salvas, setSalvas] = useState([])

  // Filtra na hora. Antes so valia depois de clicar "Aplicar filtros": quem
  // marcava uma caixa via a lista continuar igual e concluia que a tela
  // estava quebrada. Com 3 propostas nao ha o que adiar.
  const lista = useMemo(
    () =>
      propostas.filter(
        (p) =>
          (tipoSel.length === 0 || tipoSel.includes(p.nivel))
          && (modSel.length === 0 || modSel.some((m) => p.local.startsWith(m)))
          && (!area || p.area === area),
      ),
    [tipoSel, modSel, area],
  )

  const filtrando = tipoSel.length > 0 || modSel.length > 0 || !!area

  return (
    <Layout>
      <section className="page-hero container propostas-hero">
        <h1 className="page-title">Propostas para você</h1>
        <p className="page-subtitle">
          Vagas, estágios e oportunidades de entrada, com base no seu perfil.
        </p>
      </section>

      {/* Dado real primeiro; as vagas de exemplo vem depois, com o aviso. */}
      <OndeContratam />

      <section className="container propostas">
        <aside className="filtros">
          <h2 className="filtros__title">
            <AlignLeft size={20} /> Filtros
          </h2>

          <fieldset>
            <legend>Tipo de vaga</legend>
            {tipos.map((t) => (
              <label key={t} className="check">
                <input type="checkbox" checked={tipoSel.includes(t)} onChange={() => setTipoSel(toggle(tipoSel, t))} />
                {t}
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>Modalidade</legend>
            {modalidades.map((m) => (
              <label key={m.id} className="check">
                <input type="checkbox" checked={modSel.includes(m.id)} onChange={() => setModSel(toggle(modSel, m.id))} />
                {m.id} ({m.quantas})
              </label>
            ))}
          </fieldset>

          <fieldset className="filtros__area">
            <legend>Área</legend>
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Todas as áreas</option>
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </fieldset>

          <button
            type="button"
            className="btn btn--outline filtros__apply"
            disabled={!filtrando}
            onClick={() => { setTipoSel([]); setModSel([]); setArea('') }}
          >
            Limpar filtros
          </button>
        </aside>

        <div className="proposta-col">
          <p className="proposta-aviso">
            <strong>Estas vagas são exemplos.</strong> CAGED e RAIS são microdados
            não-identificados: não trazem empregador nem vaga aberta, então não há
            fonte pública para preencher esta lista. O que é medido de verdade é a
            faixa salarial mostrada em cada card.
          </p>
          <p className="proposta-contagem" aria-live="polite">
            {filtrando
              ? `${lista.length} de ${propostas.length} propostas`
              : `${propostas.length} propostas`}
          </p>

          <ul className="proposta-list">
            {lista.length === 0 && <li className="proposta-empty">Nenhuma proposta encontrada com esses filtros.</li>}
          {lista.map((p) => {
            const salva = salvas.includes(p.id)
            const referencia = referenciaDoCargo(mercado[cboDaArea(p.area)], p.nivel)
            return (
              <li key={p.id} className="proposta card">
                <CompanyLogo logo={p.logo} size={128} radius={14} className="proposta__logo" />
                <div className="proposta__info">
                  <h3>{p.titulo}</h3>
                  <p>{p.empresa}</p>
                  <div className="proposta__tags">
                    <span className="chip">
                      <MapPin size={16} /> {p.local}
                    </span>
                    <span className="chip chip--yellow">
                      <BriefcaseBusiness size={16} /> {p.nivel}
                    </span>
                  </div>
                  {referencia && !referencia.semDado && (
                    <p className="proposta__mercado">
                      Quem já trabalha nisso em {referencia.municipio} ganha, na mediana,
                      {' '}<strong>{reais(referencia.mediana)}</strong> neste nível.
                      {' '}RAIS {referencia.ano}, {referencia.amostra} vínculos.
                    </p>
                  )}
                  {referencia?.semDado && (
                    <p className="proposta__mercado proposta__mercado--vazio">
                      Não há faixa medida para estágio na RAIS {referencia.ano}: bolsa de
                      estágio não é vínculo formal.
                    </p>
                  )}
                </div>
                {p.poucaVisibilidade && (
                  <span className="proposta__flag">
                    <EyeOff size={12} /> Pouca visibilidade
                  </span>
                )}
                <button
                  className={`proposta__save${salva ? ' is-saved' : ''}`}
                  aria-label={salva ? 'Remover dos salvos' : 'Salvar proposta'}
                  onClick={() => setSalvas(toggle(salvas, p.id))}
                >
                  <Bookmark size={20} fill={salva ? 'currentColor' : 'none'} />
                </button>
                <span className="proposta__when">{p.quando}</span>
              </li>
            )
          })}
        </ul>
        </div>
      </section>
    </Layout>
  )
}
