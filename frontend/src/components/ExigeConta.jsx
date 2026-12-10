import { Navigate, useLocation } from 'react-router-dom'
import { useConta } from '../contexts/Conta'

export default function ExigeConta({ children }) {
  const { entrou, carregando } = useConta()
  const { pathname } = useLocation()

  if (carregando) return null
  if (!entrou) return <Navigate to="/entrar" state={{ de: pathname }} replace />
  return children
}
