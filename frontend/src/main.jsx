import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// global.css precisa vir antes do App, senão .container sobrescreve
// os paddings/margins definidos nos CSS das páginas.
import './styles/global.css'
import App from './App'
import { ProvedorDeConta } from './contexts/Conta'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ProvedorDeConta>
        <App />
      </ProvedorDeConta>
    </BrowserRouter>
  </React.StrictMode>,
)
