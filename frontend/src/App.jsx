import { useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Propostas from './pages/Propostas'
import Salarios from './pages/Salarios'
import Empresas from './pages/Empresas'
import Global from './pages/Global'
import Perfil from './pages/Perfil'
import Notificacoes from './pages/Notificacoes'
import LabiVoo from './components/LabiVoo'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    // Link com ancora para outra pagina (ex.: Global -> /#tendencias): rola
    // ate a secao em vez de parar no topo. Sem ancora, volta ao topo.
    const alvo = hash && document.getElementById(hash.slice(1))
    if (alvo) alvo.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/propostas" element={<Propostas />} />
        <Route path="/salarios" element={<Salarios />} />
        <Route path="/empresas" element={<Empresas />} />
        <Route path="/global" element={<Global />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/notificacoes" element={<Notificacoes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* Fora das rotas: monta uma vez e nao desmonta ao navegar. */}
      <LabiVoo />
    </>
  )
}
