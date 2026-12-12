import { useState } from 'react'
import { CategoryScale, Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { fmt, fmtEixo } from '../lib/format'
import { t } from '../i18n'
import { usePreferences } from '../context/PreferencesContext'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

// Cores dos gráficos (validadas para daltonismo com o validador de paleta)
export const CORES = {
  serie: '#6a4ce2',
  gpus: '#6a4ce2',
  refrigeracao: '#00b894',
  outros: '#257de0',
  good: '#0aac23',
  warning: '#fbb315',
  critical: '#dc3c3d',
}

// Tintas dos eixos e cores das séries por tema (as do escuro foram validadas contra a superfície escura)
const TINTAS = {
  claro: { texto: '#1f2430', secundario: '#6b7282', grade: '#eceef2', eixo: '#cfd4dc', superficie: '#ffffff', borda: '#e2e5eb' },
  escuro: { texto: '#ecebf3', secundario: '#a29fb3', grade: '#2c2938', eixo: '#4a4658', superficie: '#211d2b', borda: '#3a3548' },
}
export const CORES_ESCURO = { serie: '#9887ef', gpus: '#9887ef', refrigeracao: '#00a888', outros: '#338ced', good: '#0aac23', warning: '#fbb315', critical: '#dc3c3d' }

/** Cores das séries no tema atual. */
export function useCores() {
  const { temaEfetivo } = usePreferences()
  return temaEfetivo === 'escuro' ? CORES_ESCURO : CORES
}

// Linha vertical que acompanha o ponteiro (facilita ler o valor de cada data)
const mira = {
  id: 'mira',
  afterDatasetsDraw(chart, _args, opcoes) {
    const ativo = chart.tooltip?.getActiveElements?.()
    if (!ativo?.length) return
    const { ctx, chartArea } = chart
    const x = ativo[0].element.x
    ctx.save()
    ctx.strokeStyle = opcoes.cor || '#cfd4dc'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, chartArea.top)
    ctx.lineTo(x, chartArea.bottom)
    ctx.stroke()
    ctx.restore()
  },
}

/**
 * Série temporal com uma linha. `pontos` = [{ rotulo, valor }].
 * O botão "Ver tabela" mostra os mesmos valores em tabela (acessível sem passar o mouse).
 */
export function LineChart({ pontos, unidade, casas = 0, nomeSerie, cor, altura = 260, omitidos = [] }) {
  const [tabela, setTabela] = useState(false)
  const { temaEfetivo, prefs } = usePreferences()
  const TINTA = TINTAS[temaEfetivo]
  cor = cor || (temaEfetivo === 'escuro' ? CORES_ESCURO.serie : CORES.serie)
  if (!pontos.length) return <div className="chart-empty">{t('Sem medições no período filtrado.')}</div>

  const data = {
    labels: pontos.map((p) => p.rotulo),
    datasets: [{
      label: nomeSerie,
      data: pontos.map((p) => p.valor),
      borderColor: cor,
      backgroundColor: `${cor}1a`,
      fill: true,
      borderWidth: 2,
      tension: 0.25,
      pointRadius: pontos.length === 1 ? 4 : 0,
      pointHoverRadius: 5,
      pointHoverBorderWidth: 2,
      pointHoverBorderColor: TINTA.superficie,
      pointBackgroundColor: cor,
      pointHitRadius: 14,
    }],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: prefs.reduzirMovimento ? false : { duration: 250 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      mira: { cor: TINTA.eixo },
      tooltip: {
        backgroundColor: TINTA.superficie,
        borderColor: TINTA.borda,
        borderWidth: 1,
        titleColor: TINTA.secundario,
        titleFont: { weight: '500', size: 12 },
        bodyColor: TINTA.texto,
        bodyFont: { weight: '600', size: 14 },
        padding: 10,
        displayColors: false,
        callbacks: { label: (ctx) => `${fmt(ctx.parsed.y, casas)} ${unidade}` },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: TINTA.eixo },
        ticks: { color: TINTA.secundario, maxRotation: 0, autoSkip: true, maxTicksLimit: 8, font: { size: 12 } },
      },
      y: {
        grid: { color: TINTA.grade },
        border: { display: false },
        ticks: { color: TINTA.secundario, maxTicksLimit: 5, font: { size: 12 }, callback: (v) => fmtEixo(v) },
      },
    },
  }

  return (
    <div className="chart-wrap">
      <button className="link-btn chart-toggle" onClick={() => setTabela(!tabela)}>{tabela ? t('Ver gráfico') : t('Ver tabela')}</button>
      {tabela ? (
        <div className="chart-table">
          <table>
            <thead><tr><th>{t('Período')}</th><th className="num">{nomeSerie} ({unidade})</th></tr></thead>
            <tbody>{pontos.map((p) => <tr key={p.rotulo}><td>{p.rotulo}</td><td className="num">{fmt(p.valor, casas)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div style={{ height: altura }}><Line data={data} options={options} plugins={[mira]} aria-label={`${nomeSerie} · ${t('Período')}`} role="img" /></div>
      )}
      {omitidos.length > 0 && (
        <p className="chart-note">
          {t('Fora do gráfico por ter poucas leituras: {lista}. Os totais acima incluem esses dados.', { lista: omitidos.map((p) => `${p.rotulo} (${p.total} ${t(p.total === 1 ? 'leitura' : 'leituras')})`).join(', ') })}
        </p>
      )}
    </div>
  )
}

/**
 * Barra segmentada: um todo dividido em partes (até 6). Cada parte mostra o percentual quando cabe;
 * a legenda abaixo traz nome, valor e percentual de todas.
 */
export function SegmentedBar({ partes, formatarValor }) {
  const total = partes.reduce((s, p) => s + p.valor, 0)
  if (!total) return <div className="chart-empty">{t('Sem medições no período filtrado.')}</div>
  const comShare = partes.map((p) => ({ ...p, share: (p.valor / total) * 100 }))
  return (
    <div className="segmented">
      <div className="segmented-bar" role="img" aria-label={comShare.map((p) => `${p.rotulo}: ${fmt(p.share)}%`).join(', ')}>
        {comShare.filter((p) => p.valor > 0).map((p) => (
          <span key={p.rotulo} style={{ flexGrow: p.valor, background: p.cor, color: p.textoEscuro ? '#0b0b0b' : '#fff' }} title={`${p.rotulo}: ${formatarValor(p.valor)} (${fmt(p.share)}%)`}>
            {p.share >= 9 ? `${fmt(p.share, 0)}%` : ''}
          </span>
        ))}
      </div>
      <ul className="segmented-legend">
        {comShare.map((p) => (
          <li key={p.rotulo}>
            <i style={{ background: p.cor }} />
            <span>{p.rotulo}</span>
            <b>{formatarValor(p.valor)}</b>
            <small>{fmt(p.share)}%</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Lista de medidores: uma linha por item, barra de 0 a 100% e o valor ao lado.
 * `limiteAviso` pinta a barra de amarelo quando o valor fica abaixo dele.
 */
export function MeterList({ itens, limiteAviso }) {
  return (
    <ul className="meter-list">
      {itens.map((item) => {
        const baixo = limiteAviso != null && item.valor != null && item.valor < limiteAviso
        return (
          <li key={item.rotulo}>
            <div className="meter-head">
              <span>{item.rotulo}</span>
              <b>{item.valor == null ? '—' : `${fmt(item.valor)}%`}</b>
            </div>
            <div className="meter-track"><i className={baixo ? 'is-low' : ''} style={{ width: `${Math.min(item.valor || 0, 100)}%` }} /></div>
            {item.detalhe && <small>{item.detalhe}</small>}
          </li>
        )
      })}
    </ul>
  )
}
