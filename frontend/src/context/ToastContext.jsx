import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, AlertTriangle, Info, X } from 'lucide-react'
import { t as tr } from '../i18n'

const ToastContext = createContext(() => {})

const ICONES = { critical: AlertOctagon, warning: AlertTriangle, info: Info }
let proximoId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const fechar = useCallback((id) => setToasts((lista) => lista.filter((t) => t.id !== id)), [])

  // toast({ titulo, texto, severidade, link }) — some sozinho depois de alguns segundos
  const toast = useCallback((t) => {
    const id = proximoId++
    setToasts((lista) => [...lista.slice(-3), { ...t, id }])
    setTimeout(() => fechar(id), t.severidade === 'critical' ? 10000 : 6000)
  }, [fechar])

  const value = useMemo(() => toast, [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-area" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icone = ICONES[t.severidade] || Info
          return (
            <div key={t.id} className={`toast sev-${t.severidade || 'info'}`}>
              <Icone size={18} className="toast-icon" />
              <div>
                <b>{t.titulo}</b>
                {t.texto && <p>{t.texto}</p>}
                {t.link && <Link to={t.link.to} onClick={() => fechar(t.id)}>{t.link.rotulo}</Link>}
              </div>
              <button onClick={() => fechar(t.id)} aria-label={tr('Fechar notificação')}><X size={15} /></button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
