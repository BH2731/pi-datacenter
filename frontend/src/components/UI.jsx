import { AlertOctagon, AlertTriangle, ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { SEVERIDADES } from '../lib/alertas'
import { t } from '../i18n'

export function PageIntro({ title, description, actions }) {
  return (
    <div className="page-intro">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

/** Indicador: rótulo, valor, unidade e uma linha de contexto. `tom` destaca o valor (warning/critical). */
export function StatCard({ label, value, unit, note, tom }) {
  return (
    <article className={`stat-card ${tom ? `tom-${tom}` : ''}`}>
      <span className="stat-label">{label}</span>
      <div className="stat-value">{value}{unit && <small>{unit}</small>}</div>
      {note && <p className="stat-note">{note}</p>}
    </article>
  )
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <header>
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

/** Status de eficiência da medição (Eficiente / Atenção / Crítico). */
export function StatusPill({ status }) {
  if (!status) return null
  return <span className={`pill pill-${status.tom}`}><i />{status.rotulo}</span>
}

const ICONES_SEVERIDADE = { critical: AlertOctagon, warning: AlertTriangle, info: Info }

export function SeverityPill({ severidade }) {
  const Icone = ICONES_SEVERIDADE[severidade]
  return <span className={`pill sev-pill-${severidade}`}><Icone size={13} />{t(SEVERIDADES[severidade].rotulo)}</span>
}

export function SeverityIcon({ severidade, size = 16 }) {
  const Icone = ICONES_SEVERIDADE[severidade]
  return <Icone size={size} className={`sev-icon sev-${severidade}`} aria-label={t(SEVERIDADES[severidade].rotulo)} />
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function Pagination({ pagina, totalPaginas, onChange }) {
  if (totalPaginas <= 1) return null
  return (
    <div className="pagination">
      <button className="icon-btn" disabled={pagina <= 1} onClick={() => onChange(pagina - 1)} aria-label={t('Página anterior')}><ChevronLeft size={16} /></button>
      <span>{t('Página')} <b>{pagina}</b> {t('de')} {totalPaginas}</span>
      <button className="icon-btn" disabled={pagina >= totalPaginas} onClick={() => onChange(pagina + 1)} aria-label={t('Próxima página')}><ChevronRight size={16} /></button>
    </div>
  )
}
