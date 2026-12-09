import Header from './Header'
import Footer from './Footer'
import Petals from './Petals'
import Labi from './Labi'

// O LabiVoo (a coruja que voa) NAO fica aqui: cada pagina monta o proprio
// Layout, entao ele seria montado de novo a cada navegacao e o script de voo
// carregaria outra vez. Ele vive no App.jsx, fora das rotas, e monta uma vez.
//
// `carreiraId` desce para o Labi para ele saber do que a pessoa esta
// olhando e abrir a conversa com esse contexto, em vez de cumprimentar
// no vazio. Quem nao passa nada cai na primeira carreira.
export default function Layout({ children, petals = 'soft', carreiraId }) {
  return (
    <div className="page">
      {petals && <Petals variant={petals} />}
      <Header />
      <main className="page__content">{children}</main>
      <Footer />
      <Labi carreiraId={carreiraId} />
    </div>
  )
}
