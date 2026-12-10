import { useMemo, useState } from 'react'
import { BarChart3, BriefcaseBusiness, MapPin, Search, TrendingDown, TrendingUp, X } from 'lucide-react'
import Layout from '../components/Layout'
import { usePanorama } from '../hooks/usePanorama'
import { carreiras } from '../data/mock'
import './Global.css'

const normalizar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const numero = (n) => n.toLocaleString('pt-BR')

const comSinal = (n) => `${n > 0 ? '+' : ''}${numero(n)}`

function competenciaEmTexto(c) {
  if (!c || c.length !== 6) return ''
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  return `${meses[Number(c.slice(4, 6)) - 1]} de ${c.slice(0, 4)}`
}

export default function Global() {
  const [ocupacao, setOcupacao] = useState('')
  const [regiao, setRegiao] = useState('')
  const [busca, setBusca] = useState('')
  const { dado, carregando, erro } = usePanorama(ocupacao || undefined)

  const filtrando = !!(ocupacao || regiao || busca.trim())
  const limpar = () => { setOcupacao(''); setRegiao(''); setBusca('') }

  const regioes = dado?.regioes ?? []

  const total = useMemo(() => regioes.reduce(
    (acc, r) => ({ admissoes: acc.admissoes + r.admissoes, saldo: acc.saldo + r.saldo }),
    { admissoes: 0, saldo: 0 },
  ), [regioes])

  const maiorAdmissoes = Math.max(1, ...regioes.map((r) => r.admissoes))

  const termo = normalizar(busca.trim())

  const visiveis = useMemo(() => regioes
    .filter((r) => !regiao || r.nome === regiao)
    .filter((r) => !termo
      || normalizar(r.nome).includes(termo)
      || r.ufs.some((u) => normalizar(u.uf).includes(termo))),
    [regioes, regiao, termo])

  const nomeOcupacao = dado?.ocupacao?.nome
  const quando = competenciaEmTexto(dado?.competencia)

  return (
    <Layout>
      <section className="page-hero container global-hero">
        <h1 className="page-title">
          Panorama do mercado{' '}
          <br />
          formal no Brasil
        </h1>
        <p className="page-subtitle">
          Admissões e saldo de vagas por região e por estado, somados do Novo CAGED.
          {quando && <> Competência de {quando}.</>}
        </p>
      </section>

      <section className="container global">
        <div className="global__filters">
          <label className="search global__search">
            <Search size={18} />
            <span className="sr-only">Buscar região ou estado</span>
            <input
              type="search"
              placeholder="Buscar região ou estado (ex.: PE, Nordeste)"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
          <label className="select global__filtro">
            <MapPin size={16} />
            <span className="sr-only">Região</span>
            <select value={regiao} onChange={(e) => setRegiao(e.target.value)}>
              <option value="">Todas as regiões</option>
              {regioes.map((r) => <option key={r.nome} value={r.nome}>{r.nome}</option>)}
            </select>
          </label>
          <label className="select global__filtro">
            <BriefcaseBusiness size={16} />
            <span className="sr-only">Ocupação</span>
            <select value={ocupacao} onChange={(e) => setOcupacao(e.target.value)}>
              <option value="">Todas as ocupações</option>
              {carreiras.filter((c) => c.id > 1000).map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </label>
        </div>

        {filtrando && (
          <button type="button" className="global__limpar" onClick={limpar}>
            Limpar filtros <X size={14} />
          </button>
        )}

        {erro && (
          <p className="global__aviso" role="status">
            Não foi possível carregar o panorama: {erro}. Nada é mostrado aqui sem
            dado medido, então a tela fica vazia em vez de inventar número.
          </p>
        )}

        {carregando && <p className="global__vazio">Carregando o panorama…</p>}

        {!carregando && !erro && (
          <>
            <div className="painel">
              <div className="painel__item card">
                <BriefcaseBusiness size={20} aria-hidden="true" />
                <strong>{numero(total.admissoes)}</strong>
                <span>
                  admissões no mês
                  {nomeOcupacao && <> em {nomeOcupacao}</>}
                </span>
              </div>
              <div className="painel__item card">
                {total.saldo >= 0
                  ? <TrendingUp size={20} aria-hidden="true" />
                  : <TrendingDown size={20} aria-hidden="true" />}
                <strong>{comSinal(total.saldo)}</strong>
                <span>saldo entre admissões e desligamentos</span>
              </div>
              <div className="painel__item card">
                <BarChart3 size={20} aria-hidden="true" />
                <strong>{regioes.reduce((n, r) => n + r.ufs.length, 0)}</strong>
                <span>unidades da federação com dado no mês</span>
              </div>
            </div>

            <h2 className="global__titulo">Por região</h2>

            {!visiveis.length && (
              <p className="global__vazio">Nenhuma região com esses filtros.</p>
            )}

            <ul className="regioes">
              {visiveis.map((r) => (
                <li key={r.nome} className="regiao card">
                  <div className="regiao__topo">
                    <h3>{r.nome}</h3>
                    <span className={r.saldo >= 0 ? 'selo selo--alta' : 'selo selo--baixa'}>
                      {comSinal(r.saldo)}
                    </span>
                  </div>

                  <p className="regiao__numero">
                    <strong>{numero(r.admissoes)}</strong> admissões
                  </p>

                  <div
                    className="barra"
                    role="img"
                    aria-label={`${r.nome}: ${numero(r.admissoes)} admissões`}
                  >
                    <span style={{ width: `${(r.admissoes / maiorAdmissoes) * 100}%` }} />
                  </div>

                  <ul className="ufs">
                    {[...r.ufs].sort((a, b) => b.admissoes - a.admissoes).map((u) => (
                      <li key={u.uf}>
                        <span className="ufs__sigla">{u.uf}</span>
                        <span className="ufs__num">{numero(u.admissoes)}</span>
                        <span className={u.saldo >= 0 ? 'ufs__saldo is-alta' : 'ufs__saldo is-baixa'}>
                          {comSinal(u.saldo)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>

            {dado?.metodologia && (
              <p className="global__metodologia">
                <strong>De onde vem:</strong> {dado.metodologia.fonte}.{' '}
                {dado.metodologia.observacao}
              </p>
            )}
          </>
        )}
      </section>
    </Layout>
  )
}
