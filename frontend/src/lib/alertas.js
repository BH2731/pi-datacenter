import { fmt } from './format'
import { t } from '../i18n'

/**
 * Regras que geram alertas a partir das medições. Os limites podem ser alterados em Configurações.
 * Valores padrão calibrados na base atual (5.000 medições): geram em média 3 a 4 alertas por dia.
 */
export const REGRAS_PADRAO = {
  critico: { ativo: true },
  eficienciaEnergetica: { ativo: true, limite: 75 },
  eficienciaHidrica: { ativo: true, limite: 72 },
  utilizacaoGpu: { ativo: true, limite: 98 },
  inconsistencia: { ativo: true },
}

export const TIPOS_ALERTA = {
  critico: { rotulo: 'Status crítico', severidade: 'critical' },
  eficienciaEnergetica: { rotulo: 'Eficiência energética baixa', severidade: 'warning' },
  eficienciaHidrica: { rotulo: 'Eficiência hídrica baixa', severidade: 'warning' },
  utilizacaoGpu: { rotulo: 'GPUs no limite', severidade: 'warning' },
  inconsistencia: { rotulo: 'Leitura inconsistente', severidade: 'info' },
}

export const SEVERIDADES = {
  critical: { rotulo: 'Crítico', ordem: 0 },
  warning: { rotulo: 'Aviso', ordem: 1 },
  info: { rotulo: 'Informativo', ordem: 2 },
}

/** Gera a lista de alertas (mais recentes primeiro). Uma medição pode gerar mais de um alerta. */
export function gerarAlertas(medicoes, regras, catalogo) {
  if (!medicoes || !catalogo) return []
  const r = { ...REGRAS_PADRAO, ...regras }
  const alertas = []

  for (const m of medicoes) {
    const zona = catalogo.zonaPorId[m.idZona]?.rotulo || `${t('Zona')} ${m.idZona}`
    const base = { medicaoId: m.id, dataHora: m.dataHora, idZona: m.idZona, idTurno: m.idTurno, zona }
    const add = (tipo, titulo, detalhe) =>
      alertas.push({ ...base, id: `${tipo}:${m.id}`, tipo, severidade: TIPOS_ALERTA[tipo].severidade, titulo, detalhe })

    const critica = m.idStatus === catalogo.idStatusCritico
    if (r.critico.ativo && critica) {
      add('critico', t('Operação crítica em {zona}', { zona }), t('Eficiência energética de {v}%, classificada como crítica.', { v: fmt(m.eficienciaEnergeticaPct) }))
    }
    if (r.eficienciaEnergetica.ativo && !critica && m.eficienciaEnergeticaPct < r.eficienciaEnergetica.limite) {
      add('eficienciaEnergetica', t('Eficiência energética baixa em {zona}', { zona }), t('{v}%, abaixo do limite de {l}%.', { v: fmt(m.eficienciaEnergeticaPct), l: fmt(r.eficienciaEnergetica.limite, 0) }))
    }
    if (r.eficienciaHidrica.ativo && m.eficienciaHidricaPct < r.eficienciaHidrica.limite) {
      add('eficienciaHidrica', t('Eficiência hídrica baixa em {zona}', { zona }), t('{v}%, abaixo do limite de {l}%.', { v: fmt(m.eficienciaHidricaPct), l: fmt(r.eficienciaHidrica.limite, 0) }))
    }
    if (r.utilizacaoGpu.ativo && m.utilizacaoGpusPct >= r.utilizacaoGpu.limite) {
      add('utilizacaoGpu', t('GPUs no limite em {zona}', { zona }), t('Utilização de {v}%, limite configurado em {l}%.', { v: fmt(m.utilizacaoGpusPct), l: fmt(r.utilizacaoGpu.limite, 0) }))
    }
    if (r.inconsistencia.ativo) {
      const parciais = m.energiaGpusKwh + m.energiaRefrigeracaoKwh
      if (parciais > m.consumoTotalKwh) {
        add('inconsistencia', t('Leitura de energia inconsistente em {zona}', { zona }), t('GPUs + refrigeração ({a} kWh) maior que o consumo total ({b} kWh). Verificar sensor.', { a: fmt(parciais, 0), b: fmt(m.consumoTotalKwh, 0) }))
      } else if (m.aguaReaproveitadaL > m.consumoAguaL) {
        add('inconsistencia', t('Leitura de água inconsistente em {zona}', { zona }), t('Água reaproveitada ({a} L) maior que a consumida ({b} L). Verificar sensor.', { a: fmt(m.aguaReaproveitadaL, 0), b: fmt(m.consumoAguaL, 0) }))
      }
    }
  }

  return alertas.sort((a, b) => b.dataHora.localeCompare(a.dataHora) || SEVERIDADES[a.severidade].ordem - SEVERIDADES[b.severidade].ordem)
}

export const contarPorSeveridade = (alertas) =>
  alertas.reduce((c, a) => ({ ...c, [a.severidade]: (c[a.severidade] || 0) + 1 }), { critical: 0, warning: 0, info: 0 })
