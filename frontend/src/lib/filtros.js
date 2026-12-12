import { somarDias } from './format'

export const PERIODOS = [
  { valor: '7d', rotulo: 'Últimos 7 dias', dias: 7 },
  { valor: '30d', rotulo: 'Últimos 30 dias', dias: 30 },
  { valor: '90d', rotulo: 'Últimos 90 dias', dias: 90 },
  { valor: 'tudo', rotulo: 'Todo o período' },
  { valor: 'custom', rotulo: 'Personalizado' },
]

/** Filtros numéricos do painel "Mais filtros": [campo mínimo, campo máximo, rótulo, unidade]. */
export const FAIXAS = [
  ['consumoMin', 'consumoMax', 'Consumo de energia', 'kWh'],
  ['aguaMin', 'aguaMax', 'Consumo de água', 'L'],
  ['utilizacaoGpuMin', 'utilizacaoGpuMax', 'Utilização das GPUs', '%'],
  ['eficienciaEnergeticaMin', 'eficienciaEnergeticaMax', 'Eficiência energética', '%'],
  ['eficienciaHidricaMin', 'eficienciaHidricaMax', 'Eficiência hídrica', '%'],
]

export const FILTROS_PADRAO = {
  periodo: '30d',
  dataInicio: '',
  dataFim: '',
  zonas: [],
  turnos: [],
  status: [],
  horaInicio: '',
  horaFim: '',
  ...Object.fromEntries(FAIXAS.flatMap(([min, max]) => [[min, ''], [max, '']])),
  somenteInconsistencias: false,
}

/** Quantos filtros do painel avançado estão em uso (para o contador do botão). */
export function contarAvancados(f) {
  let n = 0
  if (f.horaInicio !== '' || f.horaFim !== '') n++
  for (const [min, max] of FAIXAS) if (f[min] !== '' || f[max] !== '') n++
  if (f.somenteInconsistencias) n++
  return n
}

/**
 * Transforma o estado da tela nos parâmetros enviados para GET /api/medicoes.
 * Os períodos relativos ("últimos 7 dias") contam a partir da última medição disponível.
 */
export function resolverFiltros(f, periodoDados) {
  let dataInicio = periodoDados.inicio
  let dataFim = periodoDados.fim
  if (f.periodo === 'custom') {
    dataInicio = f.dataInicio || periodoDados.inicio
    dataFim = f.dataFim || periodoDados.fim
    if (dataInicio > dataFim) [dataInicio, dataFim] = [dataFim, dataInicio]
  } else if (f.periodo !== 'tudo') {
    const dias = PERIODOS.find((p) => p.valor === f.periodo)?.dias ?? 30
    const inicio = somarDias(periodoDados.fim, -(dias - 1))
    dataInicio = inicio < periodoDados.inicio ? periodoDados.inicio : inicio
  }

  const p = { dataInicio, dataFim }
  for (const campo of ['zonas', 'turnos', 'status']) if (f[campo].length) p[campo] = f[campo]
  for (const campo of ['horaInicio', 'horaFim']) if (f[campo] !== '') p[campo] = Number(f[campo])
  for (const [min, max] of FAIXAS) {
    if (f[min] !== '' && !Number.isNaN(Number(f[min]))) p[min] = Number(f[min])
    if (f[max] !== '' && !Number.isNaN(Number(f[max]))) p[max] = Number(f[max])
  }
  if (f.somenteInconsistencias) p.somenteInconsistencias = true
  return p
}

/** Parâmetros -> query string (listas viram parâmetros repetidos: zonas=1&zonas=3). */
export function paraQueryString(params) {
  const qs = new URLSearchParams()
  for (const [chave, valor] of Object.entries(params)) {
    if (Array.isArray(valor)) valor.forEach((v) => qs.append(chave, v))
    else if (valor !== undefined && valor !== null && valor !== '') qs.append(chave, valor)
  }
  return qs.toString()
}

/** Mesmo comportamento do filtro do backend (MedicaoSpecification), usado no modo demonstração. */
export function aplicarFiltros(medicoes, p) {
  const inicio = p.horaInicio ?? 0
  const fim = p.horaFim ?? 23
  const usaHora = p.horaInicio !== undefined || p.horaFim !== undefined
  const faixa = (v, min, max) => (min === undefined || v >= min) && (max === undefined || v <= max)

  return medicoes.filter((m) => {
    const dia = m.dataHora.slice(0, 10)
    if (p.dataInicio && dia < p.dataInicio) return false
    if (p.dataFim && dia > p.dataFim) return false
    if (usaHora) {
      const h = Number(m.dataHora.slice(11, 13))
      const dentro = inicio <= fim ? h >= inicio && h <= fim : h >= inicio || h <= fim
      if (!dentro) return false
    }
    if (p.zonas && !p.zonas.includes(m.idZona)) return false
    if (p.turnos && !p.turnos.includes(m.idTurno)) return false
    if (p.status && !p.status.includes(m.idStatus)) return false
    if (!faixa(m.consumoTotalKwh, p.consumoMin, p.consumoMax)) return false
    if (!faixa(m.consumoAguaL, p.aguaMin, p.aguaMax)) return false
    if (!faixa(m.utilizacaoGpusPct, p.utilizacaoGpuMin, p.utilizacaoGpuMax)) return false
    if (!faixa(m.eficienciaEnergeticaPct, p.eficienciaEnergeticaMin, p.eficienciaEnergeticaMax)) return false
    if (!faixa(m.eficienciaHidricaPct, p.eficienciaHidricaMin, p.eficienciaHidricaMax)) return false
    if (p.somenteInconsistencias && !(m.energiaGpusKwh + m.energiaRefrigeracaoKwh > m.consumoTotalKwh || m.aguaReaproveitadaL > m.consumoAguaL)) return false
    return true
  })
}
