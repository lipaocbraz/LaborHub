// Contrato da conversa com o mentor (issue #30).
//
// Modelado para servir aos DOIS cenarios, porque a equipe ainda nao decidiu
// se o mentor e IA ou profissional de verdade (issue #28, e a frente D esta
// bloqueada nessa decisao):
//
//   - se for IA, o autor das respostas e 'labi' e o `contexto` vira prompt;
//   - se for pessoa, o autor e o id do profissional e o `contexto` e o que
//     ele ve na tela antes de responder.
//
// O formato e o mesmo nos dois casos, e e por isso que da para adiantar esta
// parte sem esperar a decisao. Quando o back-end existir, a tabela `conversa`
// e `mensagem` devem espelhar estes campos.
//
// IMPORTANTE: as respostas aqui sao MONTADAS a partir do dado real da RAIS e
// do CAGED, nao geradas. Nenhum modelo de linguagem e chamado. Isso e de
// proposito: o diferencial que a issue #31 descreve e o mentor responder com
// o numero da regiao, nao com texto genarico de chatbot. Esta parte ja
// funciona; o que falta e decidir quem responde o que nao esta na lista.

import { carreiras } from './mock'

export const AUTOR = { LABI: 'labi', USUARIO: 'usuario' }

/** Uma conversa nova, no formato que o back-end vai receber. */
export const novaConversa = (carreiraId, regiao = 'Recife e RM') => ({
  id: `conv-${Date.now()}`,
  dono: 'usuario-demo',
  status: 'aberta',
  carreiraEmDiscussao: carreiraId,
  contexto: { perfil: 'estudante', carreira: carreiraId, regiao },
  mensagens: [],
})

export const novaMensagem = (autor, texto, fonte = null) => ({
  id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  autor,
  texto,
  fonte,
  momento: new Date().toISOString(),
})

const real = (v) => `R$ ${v.toLocaleString('pt-BR')}`
const num = (v) => v.toLocaleString('pt-BR')
const nivel = (c, n) => c.faixas.find((f) => f.nivel === n)

// As perguntas que o Labi sabe responder COM DADO. Cada uma recebe a carreira
// que o usuario esta olhando e devolve texto + a fonte, para a resposta nunca
// aparecer sem procedencia.
export const PERGUNTAS = [
  {
    id: 'quanto-ganha',
    rotulo: 'Quanto se ganha nessa área?',
    responder: (c) => {
      const jr = nivel(c, 'Júnior')
      const sr = nivel(c, 'Sênior')
      const base =
        `Em Recife, quem está começando em ${c.nome.toLowerCase()} tem ` +
        `mediana de ${real(jr.mediana)}, numa faixa de ${real(jr.min)} a ` +
        `${real(jr.max)}. Isso é de ${num(jr.amostra)} pessoas com vínculo ativo.`
      if (!sr) {
        return {
          texto:
            `${base}\n\nNão tenho dado de sênior aqui: menos de 10 pessoas ` +
            `em Recife, amostra pequena demais para eu te dar um número.`,
          fonte: 'RAIS 2025',
        }
      }
      return {
        texto:
          `${base}\n\nNo topo, a mediana vai para ${real(sr.mediana)} ` +
          `(${num(sr.amostra)} pessoas). Mas cuidado com essa comparação: o que ` +
          `eu chamo de "sênior" é quem está há mais de 5 anos na mesma ` +
          `empresa, não quem tem mais experiência.`,
        fonte: 'RAIS 2025',
      }
    },
  },
  {
    id: 'nome-oficial',
    rotulo: 'Como o governo chama essa profissão?',
    responder: (c) => ({
      texto:
        `Na CBO, a classificação oficial, essa profissão se chama ` +
        `"${c.cboOficial}".` +
        (c.aproximado
          ? `\n\nE aqui vai um aviso importante: não é exatamente a mesma ` +
            `coisa. "${c.nome}" não existe na classificação, e essa é a ` +
            `ocupação mais próxima que achei. O salário que eu te mostro é ` +
            `o dessa ocupação oficial, que inclui gente fazendo trabalho ` +
            `diferente do seu.`
          : `\n\nSe você procurar vaga pelo nome que todo mundo usa hoje, ` +
            `pode não achar nada em sistema do governo. Procure pelo nome ` +
            `oficial também.`),
      fonte: 'CBO 2002',
    }),
  },
  {
    id: 'tem-vaga',
    rotulo: 'Tem vaga nessa área em Recife?',
    responder: () => ({
      texto:
        `Em setembro de 2026 houve 2.212.174 admissões formais no Brasil. ` +
        `Em Recife, 81% das contratações estão em ocupações com amostra ` +
        `suficiente para eu falar de salário.\n\nMas preciso ser honesto ` +
        `com você: tecnologia e design juntos são só 2,4% das contratações ` +
        `de Recife. A maior parte das vagas da cidade está em comércio, ` +
        `serviços e construção.`,
      fonte: 'Novo CAGED, setembro de 2026',
    }),
  },
  {
    id: 'vale-sair',
    rotulo: 'Recife paga bem comparado à região?',
    responder: (c) => {
      const { pct, restoNordeste, amostraResto } = c.comparativo
      const jr = nivel(c, 'Júnior')
      return {
        texto:
          `No nível de entrada, Recife paga ${real(jr.mediana)} contra ` +
          `${real(restoNordeste)} no resto do Nordeste — ` +
          `${pct > 0 ? `${pct}% acima` : `${Math.abs(pct)}% abaixo`}.` +
          `\n\nDuas ressalvas: eu só tenho o arquivo do Nordeste, então não ` +
          `sei te comparar com São Paulo. E o número da região é média ` +
          `ponderada das medianas de cada cidade (${num(amostraResto)} pessoas), ` +
          `não uma mediana de verdade.`,
        fonte: 'RAIS 2025, Nordeste',
      }
    },
  },
  {
    id: 'estagio',
    rotulo: 'Quanto paga um estágio?',
    responder: () => ({
      texto:
        `Essa eu não sei, e ninguém sabe por dado público.\n\nEstágio não ` +
        `gera vínculo empregatício pela Lei 11.788/2008, então empresa ` +
        `nenhuma declara ao governo. Não existe estatística oficial de ` +
        `bolsa de estágio.\n\nQualquer número de estágio que você vir por ` +
        `aí saiu de pesquisa de empresa privada ou de palpite. Prefiro te ` +
        `dizer que não sei a te dar um número inventado.`,
      fonte: 'Lei 11.788/2008',
    }),
  },
]

export const saudacao = (carreiraId) => {
  const c = carreiras.find((x) => x.id === carreiraId) ?? carreiras[0]
  return (
    `Oi! Sou o Labi. Estou vendo que você está olhando ` +
    `${c.nome.toLowerCase()} em Recife.\n\nPosso te contar o que os ` +
    `registros do Ministério do Trabalho dizem sobre essa carreira. ` +
    `Escolhe uma pergunta:`
  )
}
