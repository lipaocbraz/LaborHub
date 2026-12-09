import { useRef, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  ChevronRight,
  Cpu,
  Globe,
  Leaf,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react'
import Layout from '../components/Layout'
import { ChoroplethWorldMap } from '../components/WorldMap'
import './Global.css'

const regioes = [
  { id: 'america-norte', nome: 'América do Norte' },
  { id: 'america-sul', nome: 'América do Sul' },
  { id: 'europa', nome: 'Europa' },
  { id: 'asia', nome: 'Ásia' },
  { id: 'oceania', nome: 'Oceania' },
]

const panorama = [
  { Icon: BriefcaseBusiness, tom: 'red', valor: '+12,3 mi', texto: 'Novas vagas no mundo', delta: '+4,2%' },
  { Icon: BarChart3, tom: 'blue', valor: 'US$ 58,7 mil', texto: 'Salário médio global', delta: '+3,1%' },
  { Icon: Users, tom: 'yellow', valor: '+190 países', texto: 'Com oportunidades ativas' },
]

const mercados = [
  { flag: '🇺🇸', nome: 'Estados Unidos', regiao: 'america-norte', areas: ['tecnologia', 'saude'], texto: 'Alta demanda em tecnologia, saúde e dados.' },
  { flag: '🇩🇪', nome: 'Alemanha', regiao: 'europa', areas: ['engenharia'], texto: 'Oportunidades em engenharia, indústria e inovação.' },
  { flag: '🇨🇦', nome: 'Canadá', regiao: 'america-norte', areas: ['tecnologia', 'construcao', 'servicos'], texto: 'Crescimento em tecnologia, construção e serviços.' },
  { flag: '🇦🇺', nome: 'Austrália', regiao: 'oceania', areas: ['saude', 'educacao', 'construcao'], texto: 'Mercado forte em saúde, educação e infraestrutura.' },
]

// Areas sairam do texto de cada card de pais acima; nao ha outra fonte.
const areas = [
  { id: 'tecnologia', nome: 'Tecnologia e dados' },
  { id: 'saude', nome: 'Saúde' },
  { id: 'engenharia', nome: 'Engenharia e indústria' },
  { id: 'construcao', nome: 'Construção e infraestrutura' },
  { id: 'educacao', nome: 'Educação' },
  { id: 'servicos', nome: 'Serviços' },
]

// Busca sem diferenciar acento nem maiuscula: "canada" acha "Canadá".
const normalizar = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const tendencias = [
  { Icon: Cpu, tom: 'blue', titulo: 'Tecnologia em expansão', texto: 'IA, dados e automação seguem entre as áreas mais aquecidas no mundo.' },
  { Icon: Leaf, tom: 'yellow', titulo: 'Carreiras sustentáveis', texto: 'Cresce a demanda por profissões ligadas à transição energética e ao meio ambiente.' },
  { Icon: Users, tom: 'red', titulo: 'Trabalho sem fronteiras', texto: 'Modelos remotos e híbridos ampliam o acesso a oportunidades internacionais.' },
]

export default function Global() {
  const [regiao, setRegiao] = useState(null)
  const [area, setArea] = useState('')
  const [busca, setBusca] = useState('')
  const mapa = useRef(null)

  // Os filtros de cima e os botoes do mapa usam o MESMO estado de regiao:
  // escolher Europa no select acende a Europa no mapa, e vice-versa.
  const termo = normalizar(busca.trim())
  const nomeDaArea = (id) => areas.find((a) => a.id === id)?.nome ?? ''
  const nomeDaRegiao = (id) => regioes.find((r) => r.id === id)?.nome ?? ''
  const mercadosVisiveis = mercados.filter((m) =>
    (!regiao || m.regiao === regiao) &&
    (!area || m.areas.includes(area)) &&
    (!termo || normalizar([m.nome, m.texto, nomeDaRegiao(m.regiao), ...m.areas.map(nomeDaArea)].join(' ')).includes(termo)))
  const tendenciasVisiveis = tendencias.filter((t) =>
    !termo || normalizar(`${t.titulo} ${t.texto}`).includes(termo))
  const filtrando = Boolean(regiao || area || termo)
  const limpar = () => { setRegiao(null); setArea(''); setBusca('') }

  // Card de pais: acende a regiao dele no mapa e sobe ate o mapa.
  const verNoMapa = (id) => {
    setRegiao(id)
    mapa.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <Layout>
      <section className="page-hero container global-hero">
        <h1 className="page-title">
          Mercado de trabalho{' '}
          <br />
          global
        </h1>
        <p className="page-subtitle">
          Explore oportunidades, salários e tendências em diferentes países e regiões do mundo.
        </p>
      </section>

      <section className="container global">
        {/* Selects nativos, como em Empresas: teclado e leitor de tela de graca. */}
        <div className="global__filters">
          <label className="search global__search">
            <Search size={18} />
            <span className="sr-only">Buscar</span>
            <input
              type="search"
              placeholder="Buscar país, área ou profissão"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
          <label className="select global__filtro">
            <MapPin size={16} />
            <span className="sr-only">Região</span>
            <select value={regiao ?? ''} onChange={(e) => setRegiao(e.target.value || null)}>
              <option value="">Região</option>
              {regioes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
            </select>
          </label>
          <label className="select global__filtro">
            <BriefcaseBusiness size={16} />
            <span className="sr-only">Área de atuação</span>
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Área de atuação</option>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          {/* Nao existe dado global por nivel (os niveis do site vem da RAIS,
              que e so Brasil). Fica visivel e desabilitado, com o motivo,
              em vez de fingir que filtra. */}
          <label className="select global__filtro is-disabled" title="Em breve: ainda não há dado global por nível">
            <BarChart3 size={16} />
            <span className="sr-only">Nível profissional</span>
            <select disabled defaultValue="">
              <option value="">Nível (em breve)</option>
            </select>
          </label>
        </div>
        {filtrando && (
          <button type="button" className="global__limpar" onClick={limpar}>
            Limpar filtros <X size={14} />
          </button>
        )}

        <div className="global-map card" ref={mapa}>
          <div className="global-map__map">
            <ChoroplethWorldMap regiao={regiao} />
          </div>
          <div className="global-map__regions">
            <h2>Explore por região</h2>
            <ul>
              {regioes.map((r) => (
                <li key={r.id}>
                  <button
                    className={regiao === r.id ? 'is-active' : ''}
                    aria-pressed={regiao === r.id}
                    onClick={() => setRegiao(regiao === r.id ? null : r.id)}
                  >
                    <Globe size={18} /> <span>{r.nome}</span> <ChevronRight size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Saiu o "Ver analise completa": apontava para #analise, que nao existe,
            e nao ha analise alem destes tres numeros. */}
        <div className="section-head global__head">
          <h2 className="serif-title">Panorama global</h2>
        </div>
        <div className="panorama">
          {panorama.map(({ Icon, tom, valor, texto, delta }) => (
            <article key={valor} className="panorama__item card">
              <span className={`icon-box icon-box--${tom}`}><Icon size={20} /></span>
              <div>
                <strong>{valor}</strong>
                <small>{texto}</small>
              </div>
              {delta && (
                <span className="panorama__delta">
                  <b>▲ {delta}</b>
                  <small>em 12 meses</small>
                </span>
              )}
            </article>
          ))}
        </div>

        <h2 className="serif-title global__head">Principais mercados em destaque</h2>
        <div className="mercados">
          {mercadosVisiveis.length === 0 && (
            <p className="global__vazio">Nenhum mercado em destaque com esses filtros.</p>
          )}
          {mercadosVisiveis.map((m) => (
            <article key={m.nome} className="mercado-pais card">
              <h3><span className="flag">{m.flag}</span> {m.nome}</h3>
              <p>{m.texto}</p>
              {/* Um botao so, sem clique no <article> (o Sonar marca clique de
                  mouse sem equivalente de teclado). O ::after do botao se
                  estica sobre o card inteiro, entao clicar em qualquer parte
                  do card continua funcionando, e o teclado usa o mesmo botao. */}
              <button
                type="button"
                className="mercado-pais__ver"
                aria-label={`Ver ${m.nome} no mapa`}
                onClick={() => verNoMapa(m.regiao)}
              >
                <ArrowRight size={16} />
              </button>
            </article>
          ))}
        </div>

        {/* Destino do "Ver tendencias" da Home. Aqui ja aparecem todas, entao
            sai o "Ver todas as tendencias", que nao tinha para onde ir. */}
        <div id="tendencias-globais" className="section-head global__head">
          <h2 className="serif-title">Tendências globais</h2>
        </div>
        <div className="tendencias">
          {tendenciasVisiveis.length === 0 && (
            <p className="global__vazio">Nenhuma tendência com essa busca.</p>
          )}
          {tendenciasVisiveis.map(({ Icon, tom, titulo, texto }) => (
            <article key={titulo} className="tendencia card">
              <span className={`icon-box icon-box--${tom}`}><Icon size={20} /></span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </article>
          ))}
        </div>
      </section>
    </Layout>
  )
}
