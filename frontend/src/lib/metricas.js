import { dataCurta, diasEntre } from './format'

const soma = (lista, campo) => lista.reduce((total, m) => total + m[campo], 0)
const media = (lista, campo) => (lista.length ? soma(lista, campo) / lista.length : null)

export const temInconsistencia = (m) =>
  m.energiaGpusKwh + m.energiaRefrigeracaoKwh > m.consumoTotalKwh || m.aguaReaproveitadaL > m.consumoAguaL

/** Indicadores do recorte filtrado. */
export function resumir(medicoes, parametros, idStatusCritico) {
  const energiaTotal = soma(medicoes, 'consumoTotalKwh')
  const gpus = soma(medicoes, 'energiaGpusKwh')
  const refrigeracao = soma(medicoes, 'energiaRefrigeracaoKwh')
  const aguaTotal = soma(medicoes, 'consumoAguaL')
  const aguaReaproveitada = soma(medicoes, 'aguaReaproveitadaL')
  return {
    total: medicoes.length,
    energiaTotal,
    gpus,
    refrigeracao,
    outros: Math.max(energiaTotal - gpus - refrigeracao, 0),
    energiaMedia: media(medicoes, 'consumoTotalKwh'),
    aguaTotal,
    aguaReaproveitada,
    reaproveitamentoPct: aguaTotal ? (aguaReaproveitada / aguaTotal) * 100 : null,
    eficienciaEnergetica: media(medicoes, 'eficienciaEnergeticaPct'),
    eficienciaHidrica: media(medicoes, 'eficienciaHidricaPct'),
    utilizacaoGpu: media(medicoes, 'utilizacaoGpusPct'),
    // PUE estimado: energia total ÷ energia dos equipamentos de TI (aqui, as GPUs)
    pue: gpus ? energiaTotal / gpus : null,
    criticas: medicoes.filter((m) => m.idStatus === idStatusCritico).length,
    inconsistentes: medicoes.filter(temInconsistencia).length,
    custoEnergia: parametros ? energiaTotal * parametros.tarifaEnergiaKwh : null,
    custoAgua: parametros ? (aguaTotal / 1000) * parametros.tarifaAguaM3 : null,
    co2: parametros ? energiaTotal * parametros.fatorEmissaoCo2 : null,
  }
}

/**
 * Agrupa as medições no tempo: por hora em recortes de até 3 dias, por dia nos demais.
 * Retorna [{ chave, rotulo, energia, agua, aguaReaproveitada, eficienciaEnergetica, total }].
 */
export function serieTemporal(medicoes, dataInicio, dataFim) {
  const porHora = diasEntre(dataInicio, dataFim) <= 3
  const grupos = new Map()
  for (const m of medicoes) {
    const chave = porHora ? m.dataHora.slice(0, 13) : m.dataHora.slice(0, 10)
    if (!grupos.has(chave)) grupos.set(chave, [])
    grupos.get(chave).push(m)
  }
  const pontos = [...grupos.entries()].map(([chave, lista]) => ({
      chave,
      rotulo: porHora ? `${dataCurta(chave)} ${chave.slice(11, 13)}h` : dataCurta(chave),
      energia: soma(lista, 'consumoTotalKwh'),
      agua: soma(lista, 'consumoAguaL'),
      aguaReaproveitada: soma(lista, 'aguaReaproveitadaL'),
      eficienciaEnergetica: media(lista, 'eficienciaEnergeticaPct'),
      total: lista.length,
  }))

  // Dias/horas com menos da metade das leituras normais nas pontas do período (ex.: o último dia
  // ainda em andamento) puxariam a linha para baixo sem representar queda real de consumo.
  const contagens = pontos.map((p) => p.total).sort((a, b) => a - b)
  const mediana = contagens[Math.floor(contagens.length / 2)] || 0
  const incompleto = (p) => p.total < mediana / 2
  const omitidos = []
  while (pontos.length > 1 && incompleto(pontos[0])) omitidos.push(pontos.shift())
  while (pontos.length > 1 && incompleto(pontos.at(-1))) omitidos.push(pontos.pop())
  return { granularidade: porHora ? 'hora' : 'dia', pontos, omitidos }
}

/** Indicadores por zona, turno ou status. `campo` é idZona, idTurno ou idStatus. */
export function agruparPor(medicoes, campo, itens, idStatusCritico, parametros) {
  return itens.map((item) => {
    const lista = medicoes.filter((m) => m[campo] === item.id)
    const energiaTotal = soma(lista, 'consumoTotalKwh')
    const aguaTotal = soma(lista, 'consumoAguaL')
    return {
      ...item,
      total: lista.length,
      energiaTotal,
      energiaMedia: media(lista, 'consumoTotalKwh'),
      aguaTotal,
      reaproveitamentoPct: aguaTotal ? (soma(lista, 'aguaReaproveitadaL') / aguaTotal) * 100 : null,
      eficienciaEnergetica: media(lista, 'eficienciaEnergeticaPct'),
      eficienciaHidrica: media(lista, 'eficienciaHidricaPct'),
      utilizacaoGpu: media(lista, 'utilizacaoGpusPct'),
      criticas: lista.filter((m) => m.idStatus === idStatusCritico).length,
      custo: parametros ? energiaTotal * parametros.tarifaEnergiaKwh + (aguaTotal / 1000) * parametros.tarifaAguaM3 : null,
      co2: parametros ? energiaTotal * parametros.fatorEmissaoCo2 : null,
    }
  })
}
