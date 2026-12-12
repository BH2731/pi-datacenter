import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckCheck, Loader2 } from 'lucide-react'
import { useMonitor } from '../context/MonitorContext'
import FilterBar from '../components/FilterBar'
import { EmptyState, PageIntro, Panel, SeverityIcon, SeverityPill } from '../components/UI'
import { contarPorSeveridade, SEVERIDADES, TIPOS_ALERTA } from '../lib/alertas'
import { dataBr, fmt, hora, plural } from '../lib/format'
import { t } from '../i18n'

const POR_VEZ = 40

export default function Alerts() {
  const { catalogo, alertas, lidos, marcarLidos, carregando, medicoes } = useMonitor()
  const [severidades, setSeveridades] = useState([])
  const [tipo, setTipo] = useState('')
  const [somenteNaoLidos, setSomenteNaoLidos] = useState(false)
  const [limite, setLimite] = useState(POR_VEZ)

  const filtrados = useMemo(() => alertas.filter((a) =>
    (!severidades.length || severidades.includes(a.severidade)) &&
    (!tipo || a.tipo === tipo) &&
    (!somenteNaoLidos || !lidos.has(a.id))), [alertas, severidades, tipo, somenteNaoLidos, lidos])

  useEffect(() => setLimite(POR_VEZ), [filtrados.length])

  // Agrupa por dia para facilitar a leitura
  const grupos = useMemo(() => {
    const mapa = new Map()
    for (const a of filtrados.slice(0, limite)) {
      const dia = a.dataHora.slice(0, 10)
      if (!mapa.has(dia)) mapa.set(dia, [])
      mapa.get(dia).push(a)
    }
    return [...mapa.entries()]
  }, [filtrados, limite])

  if (!medicoes || !catalogo) return <div className="loading-screen"><Loader2 size={18} className="spin" /> {t('Carregando alertas…')}</div>

  const contagem = contarPorSeveridade(alertas)
  const naoLidosVisiveis = filtrados.filter((a) => !lidos.has(a.id))
  const alternarSeveridade = (s) => setSeveridades((lista) => (lista.includes(s) ? lista.filter((x) => x !== s) : [...lista, s]))

  return <>
    <PageIntro
      title={t('Alertas')}
      description={t('Gerados automaticamente a partir das medições. As regras e os limites ficam em Configurações.')}
      actions={<Link className="secondary-btn" to="/configuracoes">{t('Ajustar regras')}</Link>}
    />
    <FilterBar contagem={plural(alertas.length, 'alerta', 'alertas')} />

    <div className="mini-stats">
      <div><span>{t('Críticos')}</span><b className="text-critical">{fmt(contagem.critical, 0)}</b></div>
      <div><span>{t('Avisos')}</span><b className="text-warning">{fmt(contagem.warning, 0)}</b></div>
      <div><span>{t('Informativos')}</span><b>{fmt(contagem.info, 0)}</b></div>
      <div><span>{t('Não lidos')}</span><b>{fmt(alertas.filter((a) => !lidos.has(a.id)).length, 0)}</b></div>
    </div>

    <Panel className={carregando ? 'is-stale' : ''}>
      <div className="alert-toolbar">
        <div className="toggle-group" role="group" aria-label={t('Severidade')}>
          {Object.entries(SEVERIDADES).map(([valor, s]) => (
            <button key={valor} className={`toggle ${severidades.includes(valor) ? 'is-on' : ''}`} aria-pressed={severidades.includes(valor)} onClick={() => alternarSeveridade(valor)}>
              <SeverityIcon severidade={valor} size={14} /> {t(s.rotulo)} <small>{contagem[valor]}</small>
            </button>
          ))}
        </div>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label={t('Tipo de alerta')}>
          <option value="">{t('Todos os tipos')}</option>
          {Object.entries(TIPOS_ALERTA).map(([valor, tp]) => <option key={valor} value={valor}>{t(tp.rotulo)}</option>)}
        </select>
        <label className="check-row inline">
          <input type="checkbox" checked={somenteNaoLidos} onChange={(e) => setSomenteNaoLidos(e.target.checked)} />
          <span>{t('Somente não lidos')}</span>
        </label>
        <button className="secondary-btn push-right" disabled={!naoLidosVisiveis.length} onClick={() => marcarLidos(naoLidosVisiveis.map((a) => a.id))}>
          <CheckCheck size={15} /> {naoLidosVisiveis.length ? t('Marcar {n} como lidos', { n: fmt(naoLidosVisiveis.length, 0) }) : t('Marcar como lidos')}
        </button>
      </div>

      {filtrados.length === 0 ? (
        <EmptyState title={t('Nenhum alerta')} text={alertas.length ? t('Nenhum alerta corresponde aos filtros desta lista.') : t('Nenhuma medição do período disparou as regras de alerta.')} />
      ) : <>
        {grupos.map(([dia, lista]) => (
          <div key={dia} className="alert-day">
            <h4>{dataBr(dia)} <span>{plural(lista.length, 'alerta', 'alertas')}</span></h4>
            <ul className="alert-list">
              {lista.map((a) => {
                const lido = lidos.has(a.id)
                return (
                  <li key={a.id} className={`alert-item alert-${a.severidade} ${lido ? 'is-read' : ''}`}>
                    <span className="alert-time">{hora(a.dataHora)}</span>
                    <div className="alert-body">
                      <div className="alert-tags">
                        <SeverityPill severidade={a.severidade} />
                        <span>{t(TIPOS_ALERTA[a.tipo].rotulo)}</span>
                        <span>· {t('Turno')} {catalogo.turnoPorId[a.idTurno]?.rotulo}</span>
                        <span>· {t('Medição')} #{a.medicaoId}</span>
                      </div>
                      <b>{a.titulo}</b>
                      <p>{a.detalhe}</p>
                    </div>
                    {lido
                      ? <span className="read-label">{t('Lido')}</span>
                      : <button className="secondary-btn small" onClick={() => marcarLidos([a.id])}><Check size={14} /> {t('Marcar como lido')}</button>}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        {filtrados.length > limite && (
          <div className="load-more">
            <button className="secondary-btn" onClick={() => setLimite((l) => l + POR_VEZ)}>{t('Mostrar mais ({n} restantes)', { n: fmt(filtrados.length - limite, 0) })}</button>
          </div>
        )}
      </>}
    </Panel>
  </>
}
