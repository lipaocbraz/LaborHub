// Dados de exemplo (mock) usados nas telas enquanto não existe backend.

export const propostas = [
  {
    id: 1,
    titulo: 'UX/UI Designer - Estágio',
    area: 'Design',
    empresa: 'Nômade Tech',
    local: 'Remoto',
    nivel: 'Estágio',
    quando: 'Há 2 horas',
    logo: 'nomade',
  },
  {
    id: 2,
    titulo: 'Product Designer Júnior',
    area: 'Design',
    empresa: 'Lume Digital',
    local: 'Híbrido (Recife/ PE)',
    nivel: 'Júnior',
    quando: 'Há 5 horas',
    logo: 'lume',
  },
  {
    id: 3,
    titulo: 'Design Gráfico - Estágio',
    area: 'Design',
    empresa: 'Estúdio Soma',
    local: 'Presencial (Recife/ PE)',
    nivel: 'Estágio',
    quando: 'Há 1 dia',
    logo: 'soma',
    poucaVisibilidade: true,
  },
]

// DADO REAL, nao ilustrativo. Fonte: RAIS 2025 (Ministerio do Trabalho),
// vinculos CLT ativos em Recife. Faixa = percentil 10 a 90; a mediana e o
// ponto. Medido em 09/12/2026 a partir de 16,6 milhoes de vinculos.
//
// LEIA ANTES DE USAR: os niveis sao derivados do campo "Tempo Emprego", que
// e tempo NA EMPRESA ATUAL, nao experiencia de carreira. Quem tem 15 anos de
// carreira e trocou de emprego ano passado aparece como "junior". Por isso as
// faixas se sobrepoem muito, e a tela TEM de dizer isso: e o numero mais
// construido do produto. Ver METODOLOGIA_NIVEL abaixo.
//
// Estagiario nao aparece em nenhuma carreira porque estagio nao gera vinculo
// empregaticio (Lei 11.788/2008) e por isso nao e declarado. Nao ha fonte
// publica: inventar numero aqui seria mentir.
// Esta nota existe porque CAGED e RAIS so enxergam emprego formal com
// carteira assinada. Por definicao nao veem PJ nem informal, e em carreiras
// como design e desenvolvimento, onde PJ e comum, isso faz o salario que
// mostramos ficar ABAIXO do mercado real. E mais honesto declarar do que
// esperar alguem apontar.
export const METODOLOGIA_FORMAL =
  'Estes valores cobrem apenas emprego formal com carteira assinada, que é o '
  + 'que CAGED e RAIS registram. Contratos PJ e trabalho informal não entram. '
  + 'Em carreiras onde PJ é comum, como design e desenvolvimento, o mercado '
  + 'real tende a pagar acima do que aparece aqui.'

export const METODOLOGIA_NIVEL =
  'Os níveis são derivados do tempo na empresa atual (RAIS 2025): até 2 anos, ' +
  '2 a 5 anos e mais de 5 anos. Isso não é experiência de carreira — quem tem ' +
  'anos de profissão e trocou de emprego recentemente aparece como júnior. ' +
  'É por isso que as faixas se sobrepõem tanto.'

const cor = { junior: 'var(--blue)', pleno: 'var(--navy)', senior: 'var(--red)' }

const faixa = (nivel, min, mediana, max, amostra) => ({
  nivel, min, mediana, max, amostra, cor: cor[nivel.toLowerCase()],
  label: `R$ ${min.toLocaleString('pt-BR')} a ${max.toLocaleString('pt-BR')}`,
})

export const carreiras = [
  {
    id: 212405,
    // Recife vs resto do Nordeste, nivel junior. O 'resto' e media
    // ponderada das medianas municipais, NAO uma mediana real: para
    // isso seria preciso reprocessar o microdado inteiro.
    comparativo: { restoNordeste: 6085, amostraResto: 4420, pct: 1 },
    nome: 'Desenvolvedor de Software',
    cboOficial: 'Analista de Desenvolvimento de Sistemas',
    faixas: [
      faixa('Júnior', 2319, 6120, 14606, 2689),
      faixa('Pleno', 2999, 6627, 12962, 1742),
      faixa('Sênior', 4916, 11199, 24747, 1303),
    ],
  },
  {
    id: 262410,
    // Recife vs resto do Nordeste, nivel junior. O 'resto' e media
    // ponderada das medianas municipais, NAO uma mediana real: para
    // isso seria preciso reprocessar o microdado inteiro.
    comparativo: { restoNordeste: 2006, amostraResto: 2228, pct: 38 },
    nome: 'Designer (UX/UI, Gráfico)',
    cboOficial: 'Desenhista Industrial Gráfico',
    aproximado: true,
    faixas: [
      faixa('Júnior', 1674, 2771, 7342, 325),
      faixa('Pleno', 1772, 3421, 8695, 184),
      faixa('Sênior', 2210, 4899, 13274, 63),
    ],
  },
  {
    id: 212430,
    // Recife vs resto do Nordeste, nivel junior. O 'resto' e media
    // ponderada das medianas municipais, NAO uma mediana real: para
    // isso seria preciso reprocessar o microdado inteiro.
    comparativo: { restoNordeste: 4709, amostraResto: 154, pct: 6 },
    nome: 'QA / Analista de Testes',
    cboOficial: 'Analista de Testes de Tecnologia da Informação',
    faixas: [
      faixa('Júnior', 2203, 4986, 9074, 149),
      faixa('Pleno', 2442, 5429, 9682, 190),
      faixa('Sênior', 3575, 6962, 12714, 51),
    ],
  },
  {
    id: 212305,
    // Recife vs resto do Nordeste, nivel junior. O 'resto' e media
    // ponderada das medianas municipais, NAO uma mediana real: para
    // isso seria preciso reprocessar o microdado inteiro.
    comparativo: { restoNordeste: 9172, amostraResto: 99, pct: -35 },
    nome: 'Dados / Banco de Dados',
    cboOficial: 'Administrador de Banco de Dados',
    aproximado: true,
    faixas: [
      faixa('Júnior', 3137, 5995, 12265, 29),
      faixa('Pleno', 2336, 7660, 16695, 21),
      faixa('Sênior', 2549, 8476, 15332, 18),
    ],
  },
  {
    id: 317105,
    // Recife vs resto do Nordeste, nivel junior. O 'resto' e media
    // ponderada das medianas municipais, NAO uma mediana real: para
    // isso seria preciso reprocessar o microdado inteiro.
    comparativo: { restoNordeste: 3217, amostraResto: 56, pct: 12 },
    nome: 'Desenvolvedor Web / Front-end',
    cboOficial: 'Programador de Internet',
    faixas: [faixa('Júnior', 2030, 3616, 5064, 36)],
  },
  {
    id: 253405,
    // Recife vs resto do Nordeste, nivel junior. O 'resto' e media
    // ponderada das medianas municipais, NAO uma mediana real: para
    // isso seria preciso reprocessar o microdado inteiro.
    comparativo: { restoNordeste: 1876, amostraResto: 1057, pct: 6 },
    nome: 'Social Media',
    cboOficial: 'Analista de Mídias Sociais',
    faixas: [
      faixa('Júnior', 1559, 1995, 3696, 188),
      faixa('Pleno', 1645, 2443, 4385, 48),
    ],
  },
]

// Mantido para nao quebrar quem ainda importa faixasSalariais.
export const faixasSalariais = carreiras[0].faixas

export const empresas = [
  {
    id: 1,
    nome: 'Nexa digital',
    setor: 'Tecnologia',
    local: 'Recife, PE',
    descricao: 'Soluções digitais que conectam pessoas e negócios.',
    funcionarios: '201 - 500',
    vagas: 12,
    logo: 'nexa',
    destaque: true,
  },
  {
    id: 2,
    nome: 'Artemis Tech',
    setor: 'Tecnologia',
    local: 'São Paulo, SP',
    descricao: 'Inovação e design para experiências mais humanas.',
    funcionarios: '500 - 600+',
    vagas: 28,
    logo: 'artemis',
    destaque: true,
  },
  {
    id: 3,
    nome: 'Lumen Labs',
    setor: 'Saúde',
    local: 'Campinas, SP',
    descricao: 'Soluções digitais que conectam pessoas e negócios.',
    funcionarios: '201 - 500',
    vagas: 8,
    logo: 'lumen',
    destaque: true,
  },
  {
    id: 4,
    nome: 'Vértice',
    setor: 'Energia',
    local: 'Rio de Janeiro, RJ',
    descricao: 'Energia limpa para o futuro.',
    funcionarios: '600+',
    vagas: 19,
    logo: 'vertice',
  },
  {
    id: 5,
    nome: 'Plana Consultoria',
    setor: 'Serviço',
    local: 'Fortaleza, CE',
    descricao: 'Consultoria em gestão e pessoas.',
    funcionarios: '51 - 200',
    vagas: 5,
    logo: 'plana',
  },
]

export const notificacoes = [
  {
    grupo: 'Hoje',
    itens: [
      { tipo: 'proposta', titulo: 'Nova proposta para você!', texto: 'UI/UX Designer júnior na Artemis Tech.', quando: 'Há 17mins', nova: true },
      { tipo: 'candidatura', titulo: 'Atualização de candidatura', texto: 'A empresa Nexa Digital visualizou seu currículo.', quando: 'Há 45mins', nova: true },
      { tipo: 'atualizacao', titulo: 'Recomendação de vaga', texto: 'Com base no seu perfil, confira: Designer de Produto.', quando: 'Há 1h', nova: true },
    ],
  },
  {
    grupo: 'Ontem',
    itens: [
      { tipo: 'proposta', titulo: 'Oportunidade incrível!', texto: 'Desenvolvedor Front-end na Inova Solutions.', quando: 'Ontem, 16:24' },
      { tipo: 'candidatura', titulo: 'Candidatura enviada!', texto: 'Sua candidatura para UI Designer na Beta Studio foi enviada.', quando: 'Ontem, 10:27' },
    ],
  },
  {
    grupo: 'Essa semana',
    itens: [
      { tipo: 'atualizacao', titulo: 'Novas vagas em destaque', texto: 'Confira oportunidades em Tecnologia na sua região.', quando: 'Há 2 dias' },
      { tipo: 'proposta', titulo: 'Vaga popular na sua área', texto: 'UI/UX Designer Pleno na InovaTech.', quando: 'Há 3 dias' },
      { tipo: 'candidatura', titulo: 'Atualização da candidatura', texto: 'Você avançou para a próxima etapa na Artemis Tech.', quando: 'Há 4 dias' },
    ],
  },
]
