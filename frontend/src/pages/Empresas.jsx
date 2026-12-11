import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, Bookmark, ChevronDown, ChevronLeft, ChevronRight, Search, Users, X,
} from 'lucide-react'
import Layout from '../components/Layout'
import CompanyLogo from '../components/CompanyLogo'
import SetoresReais from '../components/SetoresReais'
import { empresas } from '../data/mock'
import './Empresas.css'

const EmpresaLogo = ({ e }) => <CompanyLogo logo={e.logo} size={76} radius={12} />

const POR_PAGINA = 4

// Os filtros saem do próprio dado, não de uma lista fixa: se amanhã entrar
// uma empresa de Salvador, "Salvador" aparece sozinho na lista.
const opcoes = (campo) => [...new Set(empresas.map((e) => e[campo]))].sort()

const ORDENS = {
  relevantes: { rotulo: 'Mais relevantes', cmp: (a, b) => b.vagas - a.vagas },
  nome: { rotulo: 'Nome (A-Z)', cmp: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR') },
}

export default function Empresas() {
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [salvas, setSalvas] = useState([1])
  const [setor, setSetor] = useState('')
  const [local, setLocal] = useState('')
  const [tamanho, setTamanho] = useState('')
  const [ordem, setOrdem] = useState('relevantes')
  const [aberta, setAberta] = useState(null)

  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return empresas
      .filter((e) => (!t || e.nome.toLowerCase().includes(t)))
      .filter((e) => (!setor || e.setor === setor))
      .filter((e) => (!local || e.local === local))
      .filter((e) => (!tamanho || e.funcionarios === tamanho))
      .sort(ORDENS[ordem].cmp)
  }, [busca, setor, local, tamanho, ordem])

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))

  // Filtrar some com páginas: sem isso, quem está na página 2 e filtra até
  // sobrar uma página vê uma lista vazia e acha que não há resultado.
  useEffect(() => {
    if (pagina > paginas) setPagina(1)
  }, [pagina, paginas])

  const visiveis = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const destaques = empresas.filter((e) => e.destaque)

  const toggleSalva = (id) =>
    setSalvas((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const limpar = () => {
    setBusca(''); setSetor(''); setLocal(''); setTamanho(''); setPagina(1)
  }

  const temFiltro = busca || setor || local || tamanho

  return (
    <Layout>
      <section className="page-hero container empresas-hero">
        <h1 className="page-title">Empresas</h1>
        <p className="page-subtitle">
          Conheça as empresas do mercado, explore sua cultura, benefícios e oportunidades.
        </p>
      </section>

      {/* Dado real primeiro; as empresas de exemplo vem depois, com o aviso. */}
      <SetoresReais />

      <section className="container empresas">
        {/* O aviso vem antes de tudo o que e exemplo (destaques e lista), nao
            no meio: quem le de cima para baixo tem de saber antes. */}
        <p className="empresa-aviso">
          <strong>Daqui para baixo, as empresas são exemplos.</strong> CAGED e RAIS não
          trazem nome nem CNPJ de empregador, então nenhuma lista de empresas sai de
          fonte pública. O dado medido está nos setores acima, em Salários e no Panorama.
        </p>
        <div className="empresas__filters">
          <label className="search empresas__search">
            <Search size={20} />
            <span className="sr-only">Buscar empresas</span>
            <input
              placeholder="Buscar empresas"
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setPagina(1) }}
            />
          </label>

          <label className="empresas__pill-wrap">
            <span className="sr-only">Filtrar por setor</span>
            <select
              className="select empresas__pill"
              value={setor}
              onChange={(e) => { setSetor(e.target.value); setPagina(1) }}
            >
              <option value="">Setor</option>
              {opcoes('setor').map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label className="empresas__pill-wrap">
            <span className="sr-only">Filtrar por localização</span>
            <select
              className="select empresas__pill"
              value={local}
              onChange={(e) => { setLocal(e.target.value); setPagina(1) }}
            >
              <option value="">Localização</option>
              {opcoes('local').map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label className="empresas__pill-wrap">
            <span className="sr-only">Filtrar por tamanho</span>
            <select
              className="select empresas__pill"
              value={tamanho}
              onChange={(e) => { setTamanho(e.target.value); setPagina(1) }}
            >
              <option value="">Tamanho</option>
              {opcoes('funcionarios').map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          {temFiltro && (
            <button type="button" className="empresas__limpar" onClick={limpar}>
              Limpar filtros <X size={14} />
            </button>
          )}
        </div>

        <div className="section-head">
          <h2 className="page-title empresas__h2">Empresas em destaque</h2>
          <a href="#todas" className="link-more">Ver tudo <ArrowRight size={14} /></a>
        </div>
        <div className="destaques">
          {destaques.map((e) => (
            <article key={e.id} className="destaque card">
              <div className="destaque__top">
                <EmpresaLogo e={e} />
                <div>
                  <h3>{e.nome}</h3>
                  <small>{e.setor} - {e.local}</small>
                </div>
                <button
                  className="destaque__save"
                  aria-label={salvas.includes(e.id) ? 'Remover dos salvos' : 'Salvar empresa'}
                  aria-pressed={salvas.includes(e.id)}
                  onClick={() => toggleSalva(e.id)}
                >
                  <Bookmark size={20} fill={salvas.includes(e.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
              <p>{e.descricao}</p>
              <span className="chip chip--yellow">Exemplo</span>
            </article>
          ))}
        </div>

        <div className="section-head empresas__todas" id="todas">
          <div>
            <h2 className="page-title empresas__h2">Todas as empresas</h2>
            <small className="empresas__count">
              {filtradas.length === empresas.length
                ? `${empresas.length} empresas`
                : `${filtradas.length} de ${empresas.length} empresas`}
              {paginas > 1 && ` · página ${pagina} de ${paginas}`}
            </small>
          </div>
          <label className="empresas__sort">
            Ordenar por
            <select
              className="btn btn--outline btn--sm empresas__ordem"
              value={ordem}
              onChange={(e) => { setOrdem(e.target.value); setPagina(1) }}
            >
              {Object.entries(ORDENS).map(([k, v]) => (
                <option key={k} value={k}>{v.rotulo}</option>
              ))}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </label>
        </div>

        <ul className="empresa-list">
          {visiveis.map((e) => (
            <li key={e.id} className="empresa-row">
              <EmpresaLogo e={e} />
              <div className="empresa-row__name">
                <strong>{e.nome}</strong>
                <small>{e.setor} - {e.local}</small>
              </div>
              <span className="empresa-row__size"><Users size={20} /> {e.funcionarios}</span>
              <span className="empresa-row__vagas"><span className="chip chip--yellow">Exemplo</span></span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setAberta(aberta === e.id ? null : e.id)}
                aria-expanded={aberta === e.id}
              >
                {aberta === e.id ? 'Fechar' : 'Ver empresa'}
                {aberta === e.id ? <X size={14} /> : <ArrowRight size={14} />}
              </button>

              {aberta === e.id && (
                <div className="empresa-row__detalhe">
                  <p>{e.descricao}</p>
                  <dl>
                    <div><dt>Setor</dt><dd>{e.setor}</dd></div>
                    <div><dt>Local</dt><dd>{e.local}</dd></div>
                    <div><dt>Porte</dt><dd>{e.funcionarios} funcionários</dd></div>
                  </dl>
                  <p className="empresa-row__aviso">
                    Empresa de exemplo. Os microdados do CAGED e da RAIS são
                    não-identificados: não trazem nome nem CNPJ de empregador,
                    então esta lista ainda não vem de fonte pública.
                  </p>
                </div>
              )}
            </li>
          ))}
          {filtradas.length === 0 && (
            <li className="empresa-empty">
              Nenhuma empresa encontrada.
              {temFiltro && (
                <>
                  {' '}
                  <button type="button" className="empresa-empty__limpar" onClick={limpar}>
                    Limpar filtros
                  </button>
                </>
              )}
            </li>
          )}
        </ul>

        {paginas > 1 && (
          <nav className="pagination" aria-label="Paginação">
            <button
              className="pagination__arrow"
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={pagina === 1}
              aria-label="Página anterior"
            >
              <ChevronLeft size={20} />
            </button>
            {Array.from({ length: paginas }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                className={pagina === n ? 'is-active' : ''}
                onClick={() => setPagina(n)}
                aria-current={pagina === n ? 'page' : undefined}
              >
                {n}
              </button>
            ))}
            <button
              className="pagination__arrow"
              onClick={() => setPagina((p) => Math.min(paginas, p + 1))}
              disabled={pagina === paginas}
              aria-label="Próxima página"
            >
              <ChevronRight size={20} />
            </button>
          </nav>
        )}
      </section>
    </Layout>
  )
}
