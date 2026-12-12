import { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { useMonitor } from '../context/MonitorContext'
import FilterBar, { textoContagem } from '../components/FilterBar'
import { LineChart, MeterList, SegmentedBar, useCores } from '../components/Charts'
import { EmptyState, PageIntro, Panel, StatCard } from '../components/UI'
import { agruparPor, resumir, serieTemporal } from '../lib/metricas'
import { agua, energia, fmt, moeda } from '../lib/format'
import { t } from '../i18n'

const META_REAPROVEITAMENTO = 60 // % da água consumida que volta para o sistema

export default function Sustentabilidade() {
  const { catalogo, medicoes, params, carregando } = useMonitor()
  const CORES = useCores()

  const dados = useMemo(() => {
    if (!medicoes || !catalogo || !params) return null
    const { idStatusCritico, parametros } = catalogo
    return {
      r: resumir(medicoes, parametros, idStatusCritico),
      serie: serieTemporal(medicoes, params.dataInicio, params.dataFim),
      zonas: agruparPor(medicoes, 'idZona', catalogo.zonas, idStatusCritico, parametros),
    }
  }, [medicoes, catalogo, params])

  if (!dados) return <div className="loading-screen"><Loader2 size={18} className="spin" /> {t('Carregando indicadores…')}</div>
  const { r, serie, zonas } = dados
  const p = catalogo.parametros
  const a = agua(r.aguaTotal)
  const kwh = (v) => `${energia(v).valor} ${energia(v).unidade}`

  return <>
    <PageIntro title={t('Sustentabilidade')} description={t('Custos, emissões e uso de água calculados a partir das medições.')} />
    <FilterBar contagem={textoContagem(r.total)} />

    {r.total === 0 ? (
      <Panel><EmptyState title={t('Nenhuma medição encontrada')} text={t('Ajuste ou limpe os filtros acima.')} /></Panel>
    ) : (
      <div className={`content-stack ${carregando ? 'is-stale' : ''}`}>
        <div className="stat-grid">
          <StatCard label={t('Custo operacional estimado')} value={p ? moeda(r.custoEnergia + r.custoAgua) : '—'} note={p ? t('Energia {a} · água {b}', { a: moeda(r.custoEnergia), b: moeda(r.custoAgua) }) : t('Sem tarifas cadastradas')} />
          <StatCard label={t('Emissão de CO₂')} value={p ? fmt(r.co2 / 1000, 2) : '—'} unit="t" note={p ? t('{v} kgCO₂e por kWh', { v: fmt(p.fatorEmissaoCo2, 3) }) : undefined} />
          <StatCard label={t('Água consumida')} value={a.valor} unit={a.unidade} note={t('{v}% reaproveitada', { v: fmt(r.reaproveitamentoPct) })} tom={r.reaproveitamentoPct < META_REAPROVEITAMENTO ? 'warning' : undefined} />
          <StatCard label={t('PUE estimado')} value={fmt(r.pue, 2)} note={t('Energia total ÷ energia das GPUs')} />
        </div>

        <div className="grid-2">
          <Panel title={t('Para onde vai a energia')} subtitle={t('{v} no período', { v: kwh(r.energiaTotal) })}>
            <SegmentedBar
              partes={[
                { rotulo: 'GPUs', valor: r.gpus, cor: CORES.gpus },
                { rotulo: t('Refrigeração'), valor: r.refrigeracao, cor: CORES.refrigeracao },
                { rotulo: t('Outros sistemas'), valor: r.outros, cor: CORES.outros },
              ]}
              formatarValor={kwh}
            />
            <p className="panel-note">{t('“Outros sistemas” é a diferença entre o consumo total e a soma de GPUs e refrigeração.')}</p>
          </Panel>
          <Panel title={t('Reaproveitamento de água por zona')} subtitle={t('Meta: {v}% · barra amarela abaixo da meta', { v: META_REAPROVEITAMENTO })}>
            <MeterList
              limiteAviso={META_REAPROVEITAMENTO}
              itens={zonas.map((z) => ({ rotulo: z.rotulo, valor: z.reaproveitamentoPct, detalhe: t('{v} consumidos', { v: `${agua(z.aguaTotal).valor} ${agua(z.aguaTotal).unidade}` }) }))}
            />
          </Panel>
        </div>

        <Panel title={t('Consumo de água')} subtitle={serie.granularidade === 'hora' ? t('Litros por hora') : t('Litros por dia')}>
          <LineChart pontos={serie.pontos.map((pt) => ({ rotulo: pt.rotulo, valor: pt.agua }))} unidade="L" nomeSerie={t('Água')} cor={CORES.outros} omitidos={serie.omitidos} />
        </Panel>

        <Panel title={t('Indicadores por zona')} subtitle={t('Totais do período')}>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>{t('Zona')}</th><th className="num">{t('Energia')}</th><th className="num">{t('Água')}</th><th className="num">{t('Reaproveitamento')}</th><th className="num">{t('Ef. hídrica')}</th><th className="num">{t('Custo estimado')}</th><th className="num">CO₂ (kg)</th></tr>
              </thead>
              <tbody>
                {zonas.map((z) => (
                  <tr key={z.id}>
                    <td><b>{z.rotulo}</b><small className="cell-sub">{t(z.descricao || '')}</small></td>
                    <td className="num">{kwh(z.energiaTotal)}</td>
                    <td className="num">{agua(z.aguaTotal).valor} {agua(z.aguaTotal).unidade}</td>
                    <td className="num">{fmt(z.reaproveitamentoPct)}%</td>
                    <td className="num">{fmt(z.eficienciaHidrica)}%</td>
                    <td className="num">{z.custo == null ? '—' : moeda(z.custo)}</td>
                    <td className="num">{z.co2 == null ? '—' : fmt(z.co2, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {p && <p className="panel-note">{t('Tarifas usadas: R$ {a} por kWh e R$ {b} por m³ de água', { a: fmt(p.tarifaEnergiaKwh, 2), b: fmt(p.tarifaAguaM3, 2) })} (<code>parametros_sustentabilidade</code>).</p>}
        </Panel>
      </div>
    )}
  </>
}
