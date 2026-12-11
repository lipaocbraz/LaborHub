import { useEffect, useState } from 'react'
import { MapPin, TrendingDown, TrendingUp } from 'lucide-react'
import { ondeContratam } from '../api/mercado'
import { verPerfil } from '../api/conta'
import { useConta } from '../contexts/Conta'
import { carreiras } from '../data/mock'
import './OndeContratam.css'

// "Onde estao contratando": o que o CAGED tem de verdade no lugar de vagas.
//
// CAGED e RAIS nao trazem vaga aberta nem empregador, entao a lista de
// propostas so pode ser exemplo. O que eles trazem e ONDE cada profissao foi
// contratada no mes, que responde a mesma pergunta de quem procura emprego:
// para onde olhar. Quem entrou na conta ve a area do proprio perfil.

const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const mesPorExtenso = (c) => (c ? `${MESES[Number(c.slice(4)) - 1]} de ${c.slice(0, 4)}` : '')
const numero = (v) => v.toLocaleString('pt-BR')
const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const comSinal = (v) => (v > 0 ? `+${numero(v)}` : numero(v))

export default function OndeContratam() {
  const { entrou } = useConta()
  const [cbo, setCbo] = useState(carreiras[0].id)
  const [doPerfil, setDoPerfil] = useState(false)
  const [uf, setUf] = useState('')
  const [estado, setEstado] = useState({ carregando: true })

  // Quem entrou comeca pela area do proprio perfil. Se a area nao estiver
  // na lista de carreiras do site, fica na primeira.
  useEffect(() => {
    if (!entrou) return
    verPerfil().then((r) => {
      const daPessoa = r.ok ? r.dado?.codCbo : null
      if (daPessoa && carreiras.some((c) => c.id === daPessoa)) {
        setCbo(daPessoa)
        setDoPerfil(true)
      }
    })
  }, [entrou])

  useEffect(() => {
    let vivo = true
    setEstado({ carregando: true })
    ondeContratam(cbo, uf).then((r) => {
      if (vivo) setEstado(r.ok ? { dado: r.dado } : { erro: r.erro })
    })
    return () => { vivo = false }
  }, [cbo, uf])

  const carreira = carreiras.find((c) => c.id === cbo)
  const { dado } = estado
  const maior = dado?.cidades[0]?.admissoes ?? 1

  return (
    <section className="container contratando" aria-labelledby="contratando-titulo">
      <div className="contratando__card card">
        <div className="contratando__topo">
          <div>
            <h2 id="contratando-titulo" className="section-title">Onde estão contratando</h2>
            <p className="contratando__sub">
              As cidades que mais contrataram essa profissão no mês, segundo o Novo CAGED.
              Não são vagas abertas: é onde ela foi contratada de verdade.
            </p>
          </div>
          <div className="contratando__filtros">
            <label>
              <span>Profissão</span>
              <select value={cbo} onChange={(e) => { setCbo(Number(e.target.value)); setDoPerfil(false) }}>
                {carreiras.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <label>
              <span>Onde</span>
              <select value={uf} onChange={(e) => setUf(e.target.value)}>
                <option value="">Todo o Brasil</option>
                {UFS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
        </div>

        {doPerfil && <p className="contratando__perfil">Mostrando a área do seu perfil.</p>}

        {estado.carregando && <p className="contratando__estado">Carregando…</p>}

        {estado.erro && (
          <p className="contratando__estado">
            Não foi possível carregar: {estado.erro}. Sem a API não há número para mostrar
            aqui, e preferimos a tela vazia a um número inventado.
          </p>
        )}

        {dado && dado.cidades.length === 0 && (
          <p className="contratando__estado">
            Nenhuma admissão de {carreira?.nome} {uf ? `em ${uf}` : 'no Brasil'} em {mesPorExtenso(dado.competencia)}.
          </p>
        )}

        {dado && dado.cidades.length > 0 && (
          <>
            <p className="contratando__resumo" aria-live="polite">
              <strong>{numero(dado.total.admissoes)}</strong> admissões
              {' '}em {numero(dado.total.cidades)} {dado.total.cidades === 1 ? 'cidade' : 'cidades'}
              {uf ? ` de ${uf}` : ' do Brasil'} em {mesPorExtenso(dado.competencia)}
              {' '}· saldo{' '}
              <span className={dado.total.saldo >= 0 ? 'is-pos' : 'is-neg'}>{comSinal(dado.total.saldo)}</span>
            </p>

            <ol className="contratando__lista">
              {dado.cidades.map((c, i) => (
                <li key={c.codigoIbge} className="contratando__cidade">
                  <span className="contratando__pos">{i + 1}</span>
                  <div className="contratando__info">
                    <div className="contratando__linha">
                      <strong><MapPin size={14} /> {c.nome}/{c.uf}</strong>
                      <span>{numero(c.admissoes)} admissões</span>
                    </div>
                    <div className="contratando__barra" aria-hidden="true">
                      <span style={{ width: `${Math.max(3, (c.admissoes / maior) * 100)}%` }} />
                    </div>
                    <div className="contratando__linha contratando__detalhe">
                      <span className={c.saldo >= 0 ? 'is-pos' : 'is-neg'}>
                        {c.saldo >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {' '}saldo {comSinal(c.saldo)}
                      </span>
                      <span>
                        {c.salarioMediano !== null
                          ? <>entrada na mediana: <strong>{reais(c.salarioMediano)}</strong></>
                          : 'poucas admissões para estimar salário'}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <p className="contratando__fonte">
              Fonte: Novo CAGED (Ministério do Trabalho e Emprego), {mesPorExtenso(dado.competencia)}.
              Saldo = admissões menos desligamentos no mês. Salário de entrada só aparece com pelo
              menos 30 admissões na cidade. Cobre apenas emprego formal (CLT), e um mês só não é tendência.
            </p>
          </>
        )}
      </div>
    </section>
  )
}
