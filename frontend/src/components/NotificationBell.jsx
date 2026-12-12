import { Link } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useMonitor } from '../context/MonitorContext'
import { dataHoraBr } from '../lib/format'
import { t } from '../i18n'
import { usePopover } from './Popover'
import { SeverityIcon } from './UI'

/** Sino do topo: alertas recentes (janela configurável), não lidos primeiro. */
export default function NotificationBell() {
  const { notificacoes, naoLidas, lidos, marcarLidos, config } = useMonitor()
  const { aberto, setAberto, ref } = usePopover()
  const dias = config.notificacoes.janelaDias
  const relevantes = notificacoes.filter((a) => a.severidade !== 'info')
  const pendentes = naoLidas.filter((a) => a.severidade !== 'info')
  const lista = [...pendentes, ...relevantes.filter((a) => lidos.has(a.id))].slice(0, 8)
  const temCritico = pendentes.some((a) => a.severidade === 'critical')

  return (
    <div className="dropdown notif" ref={ref}>
      <button className="icon-btn bell" onClick={() => setAberto(!aberto)} aria-expanded={aberto} aria-label={t('Notificações: {n} não lidas', { n: pendentes.length })}>
        <Bell size={19} />
        {pendentes.length > 0 && <em className={temCritico ? 'is-critical' : ''}>{pendentes.length > 99 ? '99+' : pendentes.length}</em>}
      </button>
      {aberto && (
        <div className="dropdown-menu notif-menu">
          <header>
            <div>
              <b>{t('Notificações')}</b>
              <small>{t('Últimos {n} dias de dados', { n: dias })}</small>
            </div>
            {pendentes.length > 0 && (
              <button className="link-btn" onClick={() => marcarLidos(pendentes.map((a) => a.id))}><CheckCheck size={15} /> {t('Marcar como lidas')}</button>
            )}
          </header>
          {lista.length === 0 ? (
            <p className="notif-empty">{t('Nenhum alerta nos últimos {n} dias.', { n: dias })}</p>
          ) : (
            <ul>
              {lista.map((a) => (
                <li key={a.id} className={lidos.has(a.id) ? 'is-read' : ''}>
                  <SeverityIcon severidade={a.severidade} />
                  <div>
                    <b>{a.titulo}</b>
                    <p>{a.detalhe}</p>
                    <small>{dataHoraBr(a.dataHora)}</small>
                  </div>
                  {!lidos.has(a.id) && <button className="dot-btn" onClick={() => marcarLidos([a.id])} aria-label={t('Marcar como lida')} title={t('Marcar como lida')} />}
                </li>
              ))}
            </ul>
          )}
          <footer><Link to="/alertas" onClick={() => setAberto(false)}>{t('Ver todos os alertas')}</Link></footer>
        </div>
      )}
    </div>
  )
}
