// Formatos e listas das secoes com dado real do CAGED ("Onde estao
// contratando" em Propostas e "Setores" em Empresas).

export const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

// '202610' -> 'outubro de 2026'
export const mesPorExtenso = (c) => (c ? `${MESES[Number(c.slice(4)) - 1]} de ${c.slice(0, 4)}` : '')
export const numero = (v) => v.toLocaleString('pt-BR')
export const reais = (v) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const comSinal = (v) => (v > 0 ? `+${numero(v)}` : numero(v))
