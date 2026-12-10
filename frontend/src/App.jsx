import { useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Propostas from './pages/Propostas'
import Salarios from './pages/Salarios'
import Empresas from './pages/Empresas'
import Global from './pages/Global'
import Perfil from './pages/Perfil'
import Notificacoes from './pages/Notificacoes'
import Sobre from './pages/Sobre'
import Entrar from './pages/Entrar'
import Cadastrar from './pages/Cadastrar'
import ExigeConta from './components/ExigeConta'
import LabiVoo from './components/LabiVoo'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const ultimaRota = useRef(pathname)
  useEffect(() => {
    // Link com ancora (ex.: rodape -> /sobre#metodologia): rola ate a secao.
    // Sem ancora, so volta ao topo quando a PAGINA muda; uma ancora que nao
    // existe nao pode jogar a pessoa para o topo da pagina em que ela esta.
    const mudouDePagina = ultimaRota.current !== pathname
    ultimaRota.current = pathname
    const alvo = hash && document.getElementById(hash.slice(1))
    if (alvo) alvo.scrollIntoView({ behavior: mudouDePagina ? 'auto' : 'smooth' })
    else if (mudouDePagina) window.scrollTo(0, 0)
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
        <Route path="/panorama" element={<Global />} />
        <Route path="/global" element={<Navigate to="/panorama" replace />} />
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/cadastrar" element={<Cadastrar />} />
        <Route path="/perfil" element={<ExigeConta><Perfil /></ExigeConta>} />
        <Route path="/notificacoes" element={<ExigeConta><Notificacoes /></ExigeConta>} />
        <Route path="/sobre" element={<Sobre />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* Fora das rotas: monta uma vez e nao desmonta ao navegar. */}
      <LabiVoo />
    </>
  )
}
