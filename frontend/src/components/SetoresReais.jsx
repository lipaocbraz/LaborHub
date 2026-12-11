import { useEffect, useState } from 'react'
import { Cpu, Factory, Sprout, TrendingDown, TrendingUp, Zap } from 'lucide-react'
import { setoresDoMercado } from '../api/mercado'
import './SetoresReais.css'

// "Setores": o que o CAGED tem de verdade no lugar de empresas.
//
// CAGED e RAIS nao identificam o empregador, entao a lista de empresas so pode
// ser exemplo. O que eles trazem e o setor de cada contratacao, e isso
// responde a pergunta de quem escolhe onde trabalhar: que tipo de empresa esta
// contratando, para que funcao e pagando quanto.

const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SETOR = {
  TI: { nome: 'Tecnologia', Icone: Cpu },
  Agro: { nome: 'Agro', Icone: Sprout },
  Energia: { nome: 'Energia', Icone: Zap },
  Industria: { nome: 'Indústria', Icone: Factory },
}

const mesPorExtenso = (c) => (c ? `${MESES[Number(c.slice(4)) - 1]} de ${c.slice(0, 4)}` : '')
const numero = (v) => v.toLocaleString('pt-BR')
const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const comSinal = (v) => (v > 0 ? `+${numero(v)}` : numero(v))

export default function SetoresReais() {
  const [uf, setUf] = useState('')
  const [estado, setEstado] = useState({ carregando: true })

  useEffect(() => {
    let vivo = true
    setEstado({ carregando: true })
    setoresDoMercado(uf).then((r) => {
      if (vivo) setEstado(r.ok ? { dado: r.dado } : { erro: r.erro })
    })
    return () => { vivo = false }
  }, [uf])

  const { dado } = estado

  return (
    <section className="container setores" aria-labelledby="setores-titulo">
      <div className="setores__topo">
        <div>
          <h2 id="setores-titulo" className="section-title">Setores que estão contratando</h2>
          <p className="setores__sub">
            Os dados do governo não dizem o nome da empresa, mas dizem o setor de cada contratação.
            Aqui estão os quatro setores do LaborHub, com dado real do Novo CAGED.
          </p>
        </div>
        <label className="setores__filtro">
          <span>Onde</span>
          <select value={uf} onChange={(e) => setUf(e.target.value)}>
            <option value="">Todo o Brasil</option>
            {UFS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>

      {estado.carregando && <p className="setores__estado">Carregando…</p>}

      {estado.erro && (
        <p className="setores__estado">
          Não foi possível carregar: {estado.erro}. Sem a API não há número para mostrar
          aqui, e preferimos a tela vazia a um número inventado.
        </p>
      )}

      {dado && (
        <>
          <p className="setores__mes" aria-live="polite">
            {uf ? `Em ${uf}` : 'No Brasil'}, em {mesPorExtenso(dado.competencia)}:
          </p>
          <ul className="setores__grade">
            {dado.setores.map((s) => {
              const { nome, Icone } = SETOR[s.setor] ?? { nome: s.setor, Icone: Factory }
              return (
                <li key={s.setor} className="setor card">
                  <div className="setor__cabeca">
                    <span className="setor__icone"><Icone size={20} /></span>
                    <div>
                      <h3>{nome}</h3>
                      <p className="setor__secoes">{s.secoes.join(' · ')}</p>
                    </div>
                  </div>

                  {s.admissoes === 0 ? (
                    <p className="setor__vazio">Nenhuma admissão no mês.</p>
                  ) : (
                    <>
                      <p className="setor__numero">
                        <strong>{numero(s.admissoes)}</strong> admissões
                      </p>
                      <p className="setor__linha">
                        <span className={s.saldo >= 0 ? 'is-pos' : 'is-neg'}>
                          {s.saldo >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                          {' '}saldo {comSinal(s.saldo)}
                        </span>
                        <span>em {numero(s.cidades)} {s.cidades === 1 ? 'cidade' : 'cidades'}</span>
                      </p>
                      <p className="setor__salario">
                        {s.salarioEntrada !== null ? (
                          <>
                            Salário de entrada típico: <strong>{reais(s.salarioEntrada)}</strong>
                            <small> (base: {numero(s.admissoesComSalario)} admissões)</small>
                          </>
                        ) : 'Poucas admissões para estimar salário.'}
                      </p>
                      <p className="setor__rotulo">Quem mais contratou</p>
                      <ol className="setor__ocupacoes">
                        {s.ocupacoes.map((o, i) => (
                          <li key={o.codigoCbo}>
                            <span>{i + 1}. {o.nome}</span>
                            <span>{numero(o.admissoes)}</span>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="setores__fonte">
            Fonte: Novo CAGED (Ministério do Trabalho e Emprego), {mesPorExtenso(dado.competencia)}.
            Saldo = admissões menos desligamentos. Os totais são aproximados: cada profissão numa cidade
            conta para o setor que mais a contratou ali. O salário é a média das medianas de entrada, só
            onde houve pelo menos 30 admissões. Cobre apenas emprego formal (CLT).
          </p>
        </>
      )}
    </section>
  )
}
