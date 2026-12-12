// Modo demonstração: as 5.000 medições do script SQL do projeto (ciencia-de-dados/sql),
// no mesmo formato devolvido pela API. Este arquivo só é carregado quando VITE_USE_MOCK não é "false".
import bruto from './medicoes-demo.json'

export const medicoes = bruto.linhas.map((linha) => Object.fromEntries(bruto.campos.map((campo, i) => [campo, linha[i]])))

export const zonas = [
  { idZona: 1, nomeZona: 'Inferencia', descricao: 'Cluster destinado a cargas de inferência de IA', ativo: true },
  { idZona: 2, nomeZona: 'Cluster_GPU_A', descricao: 'Cluster de processamento GPU A', ativo: true },
  { idZona: 3, nomeZona: 'Treinamento', descricao: 'Cluster destinado a treinamento de modelos de IA', ativo: true },
  { idZona: 4, nomeZona: 'Cluster_GPU_B', descricao: 'Cluster de processamento GPU B', ativo: true },
]

export const turnos = [
  { idTurno: 1, nomeTurno: 'Tarde' },
  { idTurno: 2, nomeTurno: 'Manha' },
  { idTurno: 3, nomeTurno: 'Noite' },
]

export const status = [
  { idStatus: 1, nomeStatus: 'Atencao', descricao: 'Operação que requer atenção' },
  { idStatus: 2, nomeStatus: 'Eficiente', descricao: 'Operação classificada como eficiente' },
  { idStatus: 3, nomeStatus: 'Critico', descricao: 'Operação classificada como crítica' },
]

export const parametros = [
  { idParametro: 1, dataInicio: '2026-01-01', dataFim: null, tarifaEnergiaKwh: 0.95, tarifaAguaM3: 15, fatorEmissaoCo2: 0.05, descricao: 'Parâmetros acadêmicos utilizados no projeto' },
]

export const periodo = {
  inicio: medicoes[0].dataHora,
  fim: medicoes.at(-1).dataHora,
  totalMedicoes: medicoes.length,
}
