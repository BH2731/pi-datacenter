import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useMonitor } from '../context/MonitorContext'
import FilterBar, { textoContagem } from '../components/FilterBar'
import { LineChart, MeterList, SegmentedBar, useCores } from '../components/Charts'
import { EmptyState, PageIntro, Panel, SeverityIcon, StatCard } from '../components/UI'
import { agruparPor, resumir, serieTemporal } from '../lib/metricas'
import { contarPorSeveridade } from '../lib/alertas'
import { dataHoraBr, energia, fmt, plural } from '../lib/format'
import { t } from '../i18n'

const META_EFICIENCIA = 85 // meta de eficiência energética média (%)

export default function Dashboard() {
  const { catalogo, medicoes, params, alertas, lidos, carregando, limparFiltros } = useMonitor()
  const CORES = useCores()

  const dados = useMemo(() => {
    if (!medicoes || !catalogo || !params) return null
    const { idStatusCritico, parametros } = catalogo
    return {
      r: resumir(medicoes, parametros, idStatusCritico),
      serie: serieTemporal(medicoes, params.dataInicio, params.dataFim),
      zonas: agruparPor(medicoes, 'idZona', catalogo.zonas, idStatusCritico, parametros),
      turnos: agruparPor(medicoes, 'idTurno', catalogo.turnos, idStatusCritico, parametros),
      status: agruparPor(medicoes, 'idStatus', catalogo.status, idStatusCritico, parametros),
    }
  }, [medicoes, catalogo, params])

  if (!dados) return <div className="loading-screen"><Loader2 size={18} className="spin" /> {t('Carregando medições…')}</div>

  const { r, serie, zonas, turnos, status } = dados
  const e = energia(r.energiaTotal)
  const contagem = contarPorSeveridade(alertas)
  const corStatus = { good: CORES.good, warning: CORES.warning, critical: CORES.critical }

  return <>
    <PageIntro title={t('Visão geral')} description={t('Consumo, eficiência e alertas do datacenter no período selecionado.')} />
    <FilterBar contagem={textoContagem(r.total)} />

    {r.total === 0 ? (
      <Panel><EmptyState title={t('Nenhuma medição encontrada')} text={t('Nenhuma medição atende aos filtros escolhidos.')} action={<button className="secondary-btn" onClick={limparFiltros}>{t('Limpar filtros')}</button>} /></Panel>
    ) : (
      <div className={`content-stack ${carregando ? 'is-stale' : ''}`}>
        <div className="stat-grid">
          <StatCard label={t('Energia consumida')} value={e.valor} unit={e.unidade} note={t('Média de {v} kWh por medição', { v: fmt(r.energiaMedia, 0) })} />
          <StatCard
            label={t('Eficiência energética média')}
            value={fmt(r.eficienciaEnergetica)}
            unit="%"
            note={r.criticas ? `${plural(r.criticas, 'medição crítica', 'medições críticas')} · ${t('meta')} ${META_EFICIENCIA}%` : `${t('Meta')}: ${META_EFICIENCIA}%`}
            tom={r.eficienciaEnergetica < META_EFICIENCIA ? 'warning' : undefined}
          />
          <StatCard label={t('Eficiência hídrica média')} value={fmt(r.eficienciaHidrica)} unit="%" note={t('{v}% da água foi reaproveitada', { v: fmt(r.reaproveitamentoPct) })} />
          <StatCard label={t('Utilização média das GPUs')} value={fmt(r.utilizacaoGpu)} unit="%" note={`${t('PUE estimado')}: ${fmt(r.pue, 2)}`} />
        </div>

        <div className="grid-2-1">
          <Panel title={t('Consumo de energia')} subtitle={serie.granularidade === 'hora' ? t('kWh por hora') : t('kWh por dia')}>
            <LineChart pontos={serie.pontos.map((p) => ({ rotulo: p.rotulo, valor: p.energia }))} unidade="kWh" nomeSerie={t('Consumo')} omitidos={serie.omitidos} />
          </Panel>

          <Panel title={t('Alertas no período')} subtitle={alertas.length ? plural(alertas.length, 'alerta', 'alertas') : t('Nenhum alerta')} action={<Link className="text-link" to="/alertas">{t('Ver todos')}</Link>} className="alerts-panel">
            <div className="sev-summary">
              <span><SeverityIcon severidade="critical" /> <b>{contagem.critical}</b> {t('críticos')}</span>
              <span><SeverityIcon severidade="warning" /> <b>{contagem.warning}</b> {t('avisos')}</span>
              <span><SeverityIcon severidade="info" /> <b>{contagem.info}</b> {t('informativos')}</span>
            </div>
            {alertas.length === 0 ? (
              <p className="muted-block">{t('Nenhuma medição do período disparou as regras de alerta.')}</p>
            ) : (
              <ul className="alert-feed">
                {alertas.slice(0, 6).map((a) => (
                  <li key={a.id} className={lidos.has(a.id) ? 'is-read' : ''}>
                    <SeverityIcon severidade={a.severidade} />
                    <div><b>{a.titulo}</b><p>{a.detalhe}</p><small>{dataHoraBr(a.dataHora)}</small></div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="grid-2">
          <Panel title={t('Status das medições')} subtitle={t('Classificação de eficiência de cada leitura')}>
            <SegmentedBar
              partes={status.map((s) => ({ rotulo: s.rotulo, valor: s.total, cor: corStatus[s.tom], textoEscuro: s.tom === 'warning' }))}
              formatarValor={(v) => fmt(v, 0)}
            />
          </Panel>
          <Panel title={t('Eficiência energética por zona')} subtitle={t('Média do período · barra amarela abaixo de {v}%', { v: META_EFICIENCIA })}>
            <MeterList
              limiteAviso={META_EFICIENCIA}
              itens={zonas.map((z) => ({
                rotulo: z.rotulo,
                valor: z.eficienciaEnergetica,
                detalhe: `${energia(z.energiaTotal).valor} ${energia(z.energiaTotal).unidade} · ${plural(z.criticas, 'leitura crítica', 'leituras críticas')}`,
              }))}
            />
          </Panel>
        </div>

        <Panel title={t('Comparativo por turno')} subtitle={t('Médias por medição no período')}>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>{t('Turno')}</th><th className="num">{t('Medições')}</th><th className="num">{t('Consumo médio (kWh)')}</th><th className="num">{t('Ef. energética')}</th><th className="num">{t('Ef. hídrica')}</th><th className="num">{t('Uso das GPUs')}</th><th className="num">{t('Críticas')}</th></tr>
              </thead>
              <tbody>
                {turnos.map((tu) => (
                  <tr key={tu.id}>
                    <td><b>{tu.rotulo}</b></td>
                    <td className="num">{fmt(tu.total, 0)}</td>
                    <td className="num">{fmt(tu.energiaMedia, 0)}</td>
                    <td className="num">{fmt(tu.eficienciaEnergetica)}%</td>
                    <td className="num">{fmt(tu.eficienciaHidrica)}%</td>
                    <td className="num">{fmt(tu.utilizacaoGpu)}%</td>
                    <td className="num">{tu.criticas ? <span className="text-critical">{tu.criticas}</span> : '0'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    )}
  </>
}
