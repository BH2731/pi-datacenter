import { t } from '../i18n'

// Nomes exibidos para os valores gravados no banco (zona_cluster, turno, status_eficiencia).
const ZONAS = { Inferencia: 'Inferência', Cluster_GPU_A: 'Cluster GPU A', Treinamento: 'Treinamento', Cluster_GPU_B: 'Cluster GPU B' }
const TURNOS = { Manha: 'Manhã', Tarde: 'Tarde', Noite: 'Noite' }
const STATUS = { Eficiente: 'Eficiente', Atencao: 'Atenção', Critico: 'Crítico' }
const STATUS_TOM = { Eficiente: 'good', Atencao: 'warning', Critico: 'critical' }

const ORDEM_TURNO = ['Manha', 'Tarde', 'Noite']
const ORDEM_STATUS = ['Eficiente', 'Atencao', 'Critico']

const rotulo = (dicionario, nome) => t(dicionario[nome] || String(nome || '').replace(/_/g, ' '))
const ordenarPor = (ordem) => (a, b) => {
  const ia = ordem.indexOf(a.nome)
  const ib = ordem.indexOf(b.nome)
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.id - b.id
}

/** Converte as respostas de /zonas, /turnos, /status-eficiencia e /parametros-sustentabilidade. */
export function montarCatalogo({ zonas, turnos, status, parametros }) {
  const z = zonas
    .filter((item) => item.ativo !== false)
    .map((item) => ({ id: item.idZona, nome: item.nomeZona, rotulo: rotulo(ZONAS, item.nomeZona), descricao: item.descricao }))
    .sort((a, b) => a.id - b.id)
  const t = turnos
    .map((item) => ({ id: item.idTurno, nome: item.nomeTurno, rotulo: rotulo(TURNOS, item.nomeTurno) }))
    .sort(ordenarPor(ORDEM_TURNO))
  const s = status
    .map((item) => ({ id: item.idStatus, nome: item.nomeStatus, rotulo: rotulo(STATUS, item.nomeStatus), tom: STATUS_TOM[item.nomeStatus] || 'neutral', descricao: item.descricao }))
    .sort(ordenarPor(ORDEM_STATUS))

  // Parâmetro vigente: o mais recente sem data de fim (ou o último cadastrado)
  const vigente = [...parametros].sort((a, b) => String(b.dataInicio).localeCompare(String(a.dataInicio))).find((p) => !p.dataFim) || parametros.at(-1)

  const indice = (lista) => Object.fromEntries(lista.map((item) => [item.id, item]))
  return {
    zonas: z,
    turnos: t,
    status: s,
    zonaPorId: indice(z),
    turnoPorId: indice(t),
    statusPorId: indice(s),
    idStatusCritico: s.find((item) => item.nome === 'Critico')?.id,
    parametros: vigente
      ? { tarifaEnergiaKwh: Number(vigente.tarifaEnergiaKwh), tarifaAguaM3: Number(vigente.tarifaAguaM3), fatorEmissaoCo2: Number(vigente.fatorEmissaoCo2) }
      : null,
  }
}
