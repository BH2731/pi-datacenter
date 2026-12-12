// Tradução simples: o texto em português é a própria chave.
// t('Visão geral') -> 'Overview' quando o idioma é inglês.
// t('{n} alertas', { n: 3 }) substitui as variáveis entre chaves.
import en from './en'

export const IDIOMAS = [
  { valor: 'pt-BR', rotulo: 'Português (Brasil)' },
  { valor: 'en', rotulo: 'English' },
]

const DICIONARIOS = { en }
let idiomaAtual = 'pt-BR'

export function setIdioma(idioma) {
  idiomaAtual = DICIONARIOS[idioma] || idioma === 'pt-BR' ? idioma : 'pt-BR'
}

export const getIdioma = () => idiomaAtual
/** Locale usado para números e moeda. */
export const getLocale = () => (idiomaAtual === 'en' ? 'en-US' : 'pt-BR')

export function t(texto, vars) {
  let saida = DICIONARIOS[idiomaAtual]?.[texto] ?? texto
  if (vars) for (const [chave, valor] of Object.entries(vars)) saida = saida.replaceAll(`{${chave}}`, valor)
  return saida
}
