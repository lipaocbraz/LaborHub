import { useMemo, useState } from 'react'
import { ArrowRight, BarChart3, Info, TrendingUp, TriangleAlert, X } from 'lucide-react'
import Layout from '../components/Layout'
import { carreiras, METODOLOGIA_FORMAL, METODOLOGIA_NIVEL } from '../data/mock'
import { useFaixas } from '../hooks/useFaixas'
import './Salarios.css'

const NIVEIS = ['Júnior', 'Pleno', 'Sênior']

const marcasAte = (max) => {
  const passo = max > 15000 ? 5000 : 3000
  const fim = Math.ceil(max / passo) * passo
  return Array.from({ length: fim / passo + 1 }, (_, i) => i * passo)
}

const fmtTick = (v) => (v === 0 ? 'R$ 0' : `${v / 1000} mil`)
const real = (v) => `R$ ${v.toLocaleString('pt-BR')}`

const stats = [
  {
    Icon: BarChart3,
    tom: 'blue',
    rotulo: 'Contratações',
    valor: '2.212.174',
    texto: 'admissões formais no Brasil em setembro de 2026 (Novo CAGED)',
  },
  {
    Icon: TrendingUp,
    tom: 'red',
    rotulo: 'Cobertura',
    valor: '81% do mercado',
    texto: 'das contratações de Recife têm amostra suficiente para faixa salarial',
  },
  {
    Icon: TriangleAlert,
    tom: 'yellow',
    rotulo: 'Sem fonte pública',
    valor: 'Estágio',
    texto: 'estágio não gera vínculo empregatício, então não é declarado',
  },
]

export default function Salarios() {
  const [carreiraId, setCarreiraId] = useState(carreiras[0].id)
  const [comparandoCom, setComparandoCom] = useState(null)

  // As faixas vem da API quando ela responde, e do dado local quando nao.
  // O hook diz qual das duas, e a tela avisa a pessoa.
  const { carreira, fonte, carregando } = useFaixas(carreiraId)

  const carreiraLocal = useMemo(
    () => carreiras.find((c) => c.id === carreiraId) ?? carreiras[0],
    [carreiraId],
  )

  // A escala acompanha a carreira: o p90 do sênior de desenvolvimento passa de
  // R$ 24 mil, e o teto fixo de 12 mil que havia aqui cortava a barra ao meio.
  const marcas = useMemo(
    () => marcasAte(Math.max(...carreira.faixas.map((f) => f.max))),
    [carreira],
  )
  const escala = marcas[marcas.length - 1]

  const outra = useMemo(
    () => (comparandoCom ? carreiras.find((c) => c.id === comparandoCom) : null),
    [comparandoCom],
  )

  // So compara nivel que as DUAS tem. Front-end so tem junior; comparar o
  // senior dela com o de desenvolvimento seria comparar com o vazio.
  const niveisComuns = useMemo(() => {
    if (!outra) return []
    return NIVEIS.filter(
      (n) => carreira.faixas.some((f) => f.nivel === n)
        && outra.faixas.some((f) => f.nivel === n),
    )
  }, [carreira, outra])

  const jr = carreira.faixas[0]
  const comp = carreira.comparativo
  const maiorComp = Math.max(jr.mediana, comp.restoNordeste)
  const faltando = NIVEIS.filter(
    (n) => !carreira.faixas.some((f) => f.nivel === n),
  )

  return (
    <Layout carreiraId={carreiraId}>
      <section className="page-hero container">
        <h1 className="page-title">Salários</h1>
        <p className="page-subtitle">
          Quanto se ganha, de verdade, segundo os registros do Ministério do Trabalho.
        </p>
      </section>

      <section className="container salarios">
        <div className="faixa card">
          <h2>Faixa salarial por nível</h2>

          <div className="faixa__filters">
            <label>
              <span>Carreira</span>
              <select
                className="faixa__select"
                value={carreiraId}
                onChange={(e) => setCarreiraId(Number(e.target.value))}
              >
                {carreiras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Região</span>
              <select className="faixa__select" defaultValue="2611606" disabled>
                <option value="2611606">Recife e Região Metropolitana</option>
              </select>
            </label>
            <label>
              <span>Ano-base</span>
              <select className="faixa__select" defaultValue="2025" disabled>
                <option value="2025">RAIS 2025</option>
              </select>
            </label>
          </div>

          <p className="faixa__oficial">
            Na classificação oficial do governo (CBO), esta profissão se chama{' '}
            <strong>{carreira.cboOficial}</strong>
            {carreira.aproximado
              ? ' — é a ocupação mais próxima que existe, mas não é a mesma coisa.'
              : '.'}
          </p>

          <div className="chart">
            <div className="chart__grid" aria-hidden="true">
              {marcas.map((t) => (
                <span key={t} style={{ left: `${(t / escala) * 100}%` }} />
              ))}
            </div>

            {carreira.faixas.map((f) => (
              <div className="chart__row" key={f.nivel}>
                <span className="chart__label">{f.nivel}</span>
                <div className="chart__track">
                  <div
                    className="chart__bar"
                    style={{
                      left: `${(f.min / escala) * 100}%`,
                      width: `${((f.max - f.min) / escala) * 100}%`,
                      background: f.cor,
                    }}
                    title={`${f.label} · mediana ${real(f.mediana)} · ${f.amostra} pessoas`}
                  >
                    <span
                      className="chart__dot"
                      style={{
                        left: `${((f.mediana - f.min) / (f.max - f.min)) * 100}%`,
                      }}
                    />
                    <span className="chart__value">{real(f.mediana)}</span>
                  </div>
                </div>
                <span className="chart__amostra">{f.amostra} pessoas</span>
              </div>
            ))}

            <div className="chart__axis">
              <span className="chart__label" />
              <div className="chart__track">
                {marcas.map((t) => (
                  <span key={t} style={{ left: `${(t / escala) * 100}%` }}>
                    {fmtTick(t)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="faixa__nota">
            <Info size={15} />
            <span>
              A barra vai do percentil 10 ao 90 e o ponto é a mediana.{' '}
              {METODOLOGIA_NIVEL}
            </span>
          </p>

          {faltando.length > 0 && (
            <p className="faixa__alerta">
              <TriangleAlert size={15} />
              <span>
                Sem dado para <strong>{faltando.join(' e ')}</strong>: menos de
                10 vínculos em Recife, amostra pequena demais para publicar
                faixa. Preferimos não mostrar número a mostrar número frágil.
              </span>
            </p>
          )}
        </div>

        <div className="salarios__stats">
          {stats.map(({ Icon, tom, rotulo, valor, texto }) => (
            <article key={rotulo} className="stat card">
              <span className={`stat__label stat__label--${tom}`}>
                <Icon size={18} /> {rotulo}
              </span>
              <strong>{valor}</strong>
              <small>{texto}</small>
            </article>
          ))}
          <div className="salarios__ctas">
            <button
              type="button"
              className="btn btn--primary"
              aria-expanded={!!comparandoCom}
              onClick={() =>
                setComparandoCom((atual) =>
                  atual
                    ? null
                    : (carreiras.find((c) => c.id !== carreiraId) ?? carreiras[0]).id,
                )
              }
            >
              {comparandoCom ? 'Fechar comparação' : 'Comparar com outra carreira'}
              {comparandoCom ? <X size={18} /> : <ArrowRight size={18} />}
            </button>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => window.dispatchEvent(new CustomEvent('labi:abrir'))}
            >
              Falar com o Labi
            </button>
          </div>
        </div>

        {outra && (
          <section className="comparar card" aria-label="Comparação de carreiras">
            <div className="comparar__topo">
              <h3>Comparando com</h3>
              <select
                className="faixa__select"
                value={comparandoCom}
                onChange={(e) => setComparandoCom(Number(e.target.value))}
              >
                {carreiras
                  .filter((c) => c.id !== carreiraId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.nome}</option>
                  ))}
              </select>
            </div>

            {niveisComuns.length === 0 ? (
              <p className="comparar__vazio">
                Não dá para comparar: <strong>{carreira.nome}</strong> e{' '}
                <strong>{outra.nome}</strong> não têm nenhum nível com dado em
                comum em Recife.
              </p>
            ) : (
              <>
                <table className="comparar__tabela">
                  <thead>
                    <tr>
                      <th scope="col">Nível</th>
                      <th scope="col">{carreira.nome}</th>
                      <th scope="col">{outra.nome}</th>
                      <th scope="col">Diferença</th>
                    </tr>
                  </thead>
                  <tbody>
                    {niveisComuns.map((n) => {
                      const a = carreira.faixas.find((f) => f.nivel === n)
                      const b = outra.faixas.find((f) => f.nivel === n)
                      const pct = Math.round((a.mediana - b.mediana) * 100 / b.mediana)
                      return (
                        <tr key={n}>
                          <th scope="row">{n}</th>
                          <td>
                            {real(a.mediana)}
                            <small>{a.amostra} pessoas</small>
                          </td>
                          <td>
                            {real(b.mediana)}
                            <small>{b.amostra} pessoas</small>
                          </td>
                          <td
                            className={pct >= 0 ? 'comparar__sobe' : 'comparar__desce'}
                          >
                            {pct > 0 ? '+' : ''}{pct}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                {niveisComuns.length < NIVEIS.length && (
                  <p className="comparar__aviso">
                    Comparando só {niveisComuns.join(' e ').toLowerCase()}: nos
                    outros níveis uma das duas não tem amostra suficiente em
                    Recife, e comparar com o vazio não diz nada.
                  </p>
                )}
              </>
            )}
          </section>
        )}

        <p className="salarios__fonte">
          Fonte: RAIS 2025 e Novo CAGED (Ministério do Trabalho e Emprego),
          classificação CBO 2002. Vínculos CLT ativos. Valores mensais brutos em
          reais, nominais, sem correção pela inflação.
        </p>

        <p className="salarios__formal">
          <TriangleAlert size={15} aria-hidden="true" />
          {METODOLOGIA_FORMAL}
        </p>

        {/* De onde veio o numero. Mostrar dado local como se fosse fresco
            seria o mesmo erro dos numeros inventados: a tela afirmando mais
            do que sabe. */}
        <p className={`salarios__origem salarios__origem--${fonte}`} aria-live="polite">
          {carregando && 'Buscando os dados mais recentes…'}
          {!carregando && fonte === 'api' && 'Dados ao vivo do banco (RAIS 2025).'}
          {!carregando && fonte === 'local' && 'A API não respondeu: estes números são a última cópia local, de RAIS 2025.'}
        </p>

        <div className="salarios__extra">
          <article className="comparativo card">
            <h3>Recife vs. resto do Nordeste (Júnior)</h3>
            <p className="comparativo__delta">
              <strong>
                {comp.pct > 0 ? '+' : ''}
                {comp.pct}%
              </strong>{' '}
              {comp.pct > 0 ? 'acima' : 'abaixo'} do resto da região
            </p>
            <div className="comparativo__bar">
              <small>Recife — {real(jr.mediana)}</small>
              <span className="bar">
                <span
                  style={{
                    width: `${(jr.mediana / maiorComp) * 100}%`,
                    background: 'var(--blue)',
                  }}
                />
              </span>
            </div>
            <div className="comparativo__bar">
              <small>Resto do Nordeste — {real(comp.restoNordeste)}</small>
              <span className="bar">
                <span
                  style={{
                    width: `${(comp.restoNordeste / maiorComp) * 100}%`,
                    background: '#3a43a3',
                  }}
                />
              </span>
            </div>
            <small className="comparativo__nota">
              Só temos o arquivo do Nordeste da RAIS, então não é comparação com
              o Brasil. O valor da região é média ponderada das medianas
              municipais ({comp.amostraResto} pessoas), não uma mediana real.
            </small>
          </article>

          <article className="ninguem card">
            <h3>O que ninguém conta</h3>
            <ul>
              <li>
                O governo chama esta profissão de{' '}
                <strong>{carreira.cboOficial}</strong>, e buscar pelo nome de
                hoje não acha nada
              </li>
              <li>
                Os níveis saem do tempo na empresa atual, não da experiência:
                quem troca de emprego “vira júnior” na estatística
              </li>
              <li>
                Estágio não aparece em dado nenhum, porque não gera vínculo
                empregatício
              </li>
              <li>
                Em 3,5% das ocupações algum nível não tem faixa: o salário
                é um valor único, normalmente piso de sindicato
              </li>
            </ul>
          </article>
        </div>
      </section>
    </Layout>
  )
}
