import { getIdioma, getLocale, t } from '../i18n'

const formatos = new Map()
function numero(casas) {
  const chave = `${getLocale()}:${casas}`
  if (!formatos.has(chave)) {
    formatos.set(chave, new Intl.NumberFormat(getLocale(), { minimumFractionDigits: casas, maximumFractionDigits: casas }))
  }
  return formatos.get(chave)
}

/** 1234.5 -> "1.234,5" (pt-BR) ou "1,234.5" (en) */
export const fmt = (valor, casas = 1) => (valor == null || Number.isNaN(valor) ? '—' : numero(casas).format(valor))

/** Valores grandes de eixo: 12500 -> "12,5 mil" / "12.5k" */
export function fmtEixo(v) {
  if (Math.abs(v) < 1000) return fmt(v, 0)
  const casas = v % 1000 === 0 ? 0 : 1
  return getIdioma() === 'en' ? `${fmt(v / 1000, casas)}k` : `${fmt(v / 1000, casas)} mil`
}

/** Energia em kWh, passando para MWh a partir de 10.000 kWh. */
export function energia(kwh) {
  return kwh >= 10000 ? { valor: fmt(kwh / 1000, 1), unidade: 'MWh' } : { valor: fmt(kwh, 0), unidade: 'kWh' }
}

/** Água em litros, passando para m³ a partir de 10.000 L. */
export function agua(litros) {
  return litros >= 10000 ? { valor: fmt(litros / 1000, 1), unidade: 'm³' } : { valor: fmt(litros, 0), unidade: 'L' }
}

export const moeda = (v) => new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v)

// As datas da API chegam como "2026-05-01T08:00:00" (sem fuso) e são tratadas como horário local.
// Português: dd/mm/aaaa · Inglês: mm/dd/yyyy
const pad = (n) => String(n).padStart(2, '0')
const ingles = () => getIdioma() === 'en'
export const dataBr = (iso) => {
  if (!iso) return '—'
  const [a, m, d] = [iso.slice(0, 4), iso.slice(5, 7), iso.slice(8, 10)]
  return ingles() ? `${m}/${d}/${a}` : `${d}/${m}/${a}`
}
export const dataCurta = (iso) => (ingles() ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}` : `${iso.slice(8, 10)}/${iso.slice(5, 7)}`)
export const hora = (iso) => iso.slice(11, 16)
export const dataHoraBr = (iso) => `${dataBr(iso)} ${hora(iso)}`

/** "2026-05-16" + n dias -> "2026-05-xx" */
export function somarDias(isoData, dias) {
  const [a, m, d] = isoData.split('-').map(Number)
  const data = new Date(a, m - 1, d + dias)
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}`
}

export function diasEntre(inicio, fim) {
  const [a1, m1, d1] = inicio.split('-').map(Number)
  const [a2, m2, d2] = fim.split('-').map(Number)
  return Math.round((new Date(a2, m2 - 1, d2) - new Date(a1, m1 - 1, d1)) / 86400000) + 1
}

/** plural(3, 'alerta', 'alertas') -> "3 alertas" (as palavras também são traduzidas) */
export const plural = (n, um, varios) => `${fmt(n, 0)} ${t(n === 1 ? um : varios)}`
