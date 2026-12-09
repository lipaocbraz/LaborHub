import Header from './Header'
import Footer from './Footer'
import Petals from './Petals'
import Labi from './Labi'
import LabiVoo from './LabiVoo'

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
      <LabiVoo />
    </div>
  )
}
