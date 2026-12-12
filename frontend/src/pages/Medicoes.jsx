import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Download, Loader2 } from 'lucide-react'
import { useMonitor } from '../context/MonitorContext'
import FilterBar, { textoContagem } from '../components/FilterBar'
import { EmptyState, PageIntro, Pagination, Panel, SeverityIcon, StatusPill } from '../components/UI'
import { dataHoraBr, fmt } from '../lib/format'
import { getIdioma, t } from '../i18n'

const COLUNAS = [
  { campo: 'dataHora', rotulo: 'Data e hora' },
  { campo: 'idZona', rotulo: 'Zona' },
  { campo: 'idTurno', rotulo: 'Turno' },
  { campo: 'idStatus', rotulo: 'Status' },
  { campo: 'consumoTotalKwh', rotulo: 'Consumo (kWh)', num: true, casas: 1 },
  { campo: 'energiaGpusKwh', rotulo: 'GPUs (kWh)', num: true, casas: 1 },
  { campo: 'energiaRefrigeracaoKwh', rotulo: 'Refrig. (kWh)', num: true, casas: 1 },
  { campo: 'consumoAguaL', rotulo: 'Água (L)', num: true, casas: 0 },
  { campo: 'aguaReaproveitadaL', rotulo: 'Reaprov. (L)', num: true, casas: 0 },
  { campo: 'utilizacaoGpusPct', rotulo: 'Uso GPU (%)', num: true, casas: 1 },
  { campo: 'eficienciaEnergeticaPct', rotulo: 'Ef. energ. (%)', num: true, casas: 1 },
  { campo: 'eficienciaHidricaPct', rotulo: 'Ef. hídr. (%)', num: true, casas: 1 },
]

const TAMANHOS = [25, 50, 100]

/** Gera um CSV no padrão brasileiro (separador ";" e vírgula decimal), que abre direto no Excel. */
function exportarCsv(linhas, catalogo, params) {
  const cabecalho = ['ID', ...COLUNAS.map((c) => t(c.rotulo))]
  const corpo = linhas.map((m) => [
    m.id,
    dataHoraBr(m.dataHora),
    catalogo.zonaPorId[m.idZona]?.rotulo,
    catalogo.turnoPorId[m.idTurno]?.rotulo,
    catalogo.statusPorId[m.idStatus]?.rotulo,
    ...COLUNAS.filter((c) => c.num).map((c) => (getIdioma() === 'en' ? String(m[c.campo]) : String(m[c.campo]).replace('.', ','))),
  ])
  const separador = getIdioma() === 'en' ? ',' : ';'
  const csv = [cabecalho, ...corpo].map((linha) => linha.join(separador)).join('\r\n')
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `medicoes_${params.dataInicio}_a_${params.dataFim}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function Medicoes() {
  const { catalogo, medicoes, params, alertas, carregando, config } = useMonitor()
  const [ordem, setOrdem] = useState({ campo: 'dataHora', desc: true })
  const [pagina, setPagina] = useState(1)
  const [tamanho, setTamanho] = useState(config.tamanhoPagina || 25)

  useEffect(() => setPagina(1), [medicoes, ordem, tamanho])

  // Medições que geraram alerta: mostra o ícone da severidade mais alta na linha
  const severidadePorMedicao = useMemo(() => {
    const mapa = new Map()
    const peso = { critical: 3, warning: 2, info: 1 }
    for (const a of alertas) if ((peso[a.severidade] || 0) > (peso[mapa.get(a.medicaoId)] || 0)) mapa.set(a.medicaoId, a.severidade)
    return mapa
  }, [alertas])

  const ordenadas = useMemo(() => {
    if (!medicoes) return []
    const { campo, desc } = ordem
    const valor = (m) => {
      if (campo === 'idZona') return catalogo.zonaPorId[m.idZona]?.rotulo || ''
      if (campo === 'idTurno') return catalogo.turnoPorId[m.idTurno]?.rotulo || ''
      if (campo === 'idStatus') return catalogo.status.findIndex((s) => s.id === m.idStatus)
      return m[campo]
    }
    return [...medicoes].sort((a, b) => {
      const va = valor(a)
      const vb = valor(b)
      const r = typeof va === 'string' ? va.localeCompare(vb) : va - vb
      return desc ? -r : r
    })
  }, [medicoes, ordem, catalogo])

  if (!medicoes || !catalogo) return <div className="loading-screen"><Loader2 size={18} className="spin" /> {t('Carregando medições…')}</div>

  const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / tamanho))
  const visiveis = ordenadas.slice((pagina - 1) * tamanho, pagina * tamanho)
  const ordenar = (campo) => setOrdem((o) => ({ campo, desc: o.campo === campo ? !o.desc : campo === 'dataHora' }))

  return <>
    <PageIntro
      title={t('Medições')}
      description={t('Todas as leituras dos sensores, com filtros detalhados.')}
      actions={<button className="secondary-btn" disabled={!ordenadas.length} onClick={() => exportarCsv(ordenadas, catalogo, params)}><Download size={15} /> {t('Exportar CSV')}</button>}
    />
    <FilterBar contagem={textoContagem(medicoes.length)} />

    <Panel className={carregando ? 'is-stale' : ''}>
      {ordenadas.length === 0 ? (
        <EmptyState title={t('Nenhuma medição encontrada')} text={t('Ajuste ou limpe os filtros acima.')} />
      ) : <>
        <div className="table-scroll">
          <table className="data-table dense">
            <thead>
              <tr>
                <th aria-label={t('Alerta')} className="col-alert" />
                {COLUNAS.map((c) => (
                  <th key={c.campo} className={c.num ? 'num' : ''} aria-sort={ordem.campo === c.campo ? (ordem.desc ? 'descending' : 'ascending') : 'none'}>
                    <button className={`sort-btn ${ordem.campo === c.campo ? 'is-sorted' : ''}`} onClick={() => ordenar(c.campo)}>
                      {t(c.rotulo)}
                      {ordem.campo === c.campo && (ordem.desc ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((m) => {
                const sev = severidadePorMedicao.get(m.id)
                return (
                  <tr key={m.id}>
                    <td className="col-alert">{sev && <SeverityIcon severidade={sev} size={15} />}</td>
                    <td className="nowrap">{dataHoraBr(m.dataHora)}</td>
                    <td className="nowrap">{catalogo.zonaPorId[m.idZona]?.rotulo}</td>
                    <td>{catalogo.turnoPorId[m.idTurno]?.rotulo}</td>
                    <td><StatusPill status={catalogo.statusPorId[m.idStatus]} /></td>
                    {COLUNAS.filter((c) => c.num).map((c) => <td key={c.campo} className="num">{fmt(m[c.campo], c.casas)}</td>)}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <label>
            {t('Linhas por página')}
            <select value={tamanho} onChange={(e) => setTamanho(Number(e.target.value))}>
              {TAMANHOS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <span className="muted">{fmt((pagina - 1) * tamanho + 1, 0)}–{fmt(Math.min(pagina * tamanho, ordenadas.length), 0)} {t('de')} {fmt(ordenadas.length, 0)}</span>
          <Pagination pagina={pagina} totalPaginas={totalPaginas} onChange={setPagina} />
        </div>
      </>}
    </Panel>
  </>
}
