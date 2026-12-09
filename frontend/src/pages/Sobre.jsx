import Layout from '../components/Layout'
import { METODOLOGIA_NIVEL } from '../data/mock'
import './Sobre.css'

// Destino dos links do rodape (Sobre, Metodologia, Contato). Antes eles
// apontavam para #sobre, #metodologia e #contato, ids que nao existiam em
// nenhuma pagina. Uma pagina so, com as tres secoes, e o Footer leva para
// /sobre#<secao>.
//
// O texto sai do que o proprio projeto ja diz (README, rodape de Salarios,
// METODOLOGIA_NIVEL): nada aqui e inventado.
export default function Sobre() {
  return (
    <Layout>
      <section className="page-hero container sobre-hero">
        <h1 className="page-title">Sobre o LaborHub</h1>
        <p className="page-subtitle">
          Quem está começando a carreira merece ver o mercado de trabalho como ele é.
        </p>
      </section>

      <div className="container sobre">
        <section id="sobre" className="sobre__secao card">
          <h2 className="section-title">Sobre</h2>
          <p>
            O LaborHub é uma plataforma que compara mercados de trabalho em quatro
            setores: TI, Agro, Energia e Indústria. O objetivo é transformar a
            experiência de quem está entrando no mercado, mostrando salários,
            contratações e oportunidades com base em dado oficial, e não em achismo.
          </p>
        </section>

        <section id="metodologia" className="sobre__secao card">
          <h2 className="section-title">Metodologia</h2>
          <p>
            Os números vêm da RAIS 2025 e do Novo CAGED, do Ministério do Trabalho e
            Emprego, com a classificação de ocupações CBO 2002. Contamos vínculos CLT
            ativos. Os salários são valores mensais brutos, em reais, sem correção
            pela inflação.
          </p>
          <p>{METODOLOGIA_NIVEL}</p>
          <p>
            Estágio não aparece nas faixas salariais: ele não gera vínculo
            empregatício (Lei 11.788/2008), então não é declarado em nenhuma base
            pública.
          </p>
        </section>

        <section id="contato" className="sobre__secao card">
          <h2 className="section-title">Contato</h2>
          <p>
            O LaborHub é um projeto acadêmico em desenvolvimento. Sugestões, dúvidas e
            problemas podem ser enviados pelo repositório do projeto no GitHub.
          </p>
          <a
            className="btn btn--primary sobre__link"
            href="https://github.com/lipaocbraz/LaborHub/issues"
            target="_blank"
            rel="noreferrer"
          >
            Falar com a equipe no GitHub
          </a>
        </section>
      </div>
    </Layout>
  )
}
