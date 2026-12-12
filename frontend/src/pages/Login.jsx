import { useState } from 'react'
import { AlertCircle, Cpu, Eye, EyeOff, Info, Loader2 } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { USE_MOCK } from '../services/api'
import { t } from '../i18n'

const EMAIL_SALVO = 'nexus_email_lembrado'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const lembrado = localStorage.getItem(EMAIL_SALVO) || ''
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [capsLock, setCapsLock] = useState(false)
  const [motivo] = useState(() => {
    const m = sessionStorage.getItem('nexus_motivo_saida')
    sessionStorage.removeItem('nexus_motivo_saida')
    return m
  })
  const [lembrar, setLembrar] = useState(Boolean(lembrado))
  const [form, setForm] = useState(() => {
    if (location.state?.email) return { email: location.state.email, password: '' }
    return USE_MOCK ? { email: 'admin@admin', password: 'admin123' } : { email: lembrado, password: '' }
  })

  if (user) return <Navigate to="/" replace />

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login({ ...form, email: form.email.trim() })
      if (lembrar) localStorage.setItem(EMAIL_SALVO, form.email.trim())
      else localStorage.removeItem(EMAIL_SALVO)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const verificarCaps = (e) => setCapsLock(e.getModifierState?.('CapsLock') || false)

  return (
    <main className="login-page">
      <aside className="login-side">
        <div className="login-side-brand">
          <span className="brand-mark"><Cpu size={18} /></span>
          <span className="brand-copy"><b>EcoFlow</b><small>{t('Datacenter de IA')}</small></span>
        </div>

        <div className="login-side-copy">
          <h2>{t('Monitoramento do datacenter')}</h2>
          <p>{t('Acompanhe o consumo de energia e água, a eficiência das zonas de processamento e os alertas da operação.')}</p>
          <ul>
            <li><b>{t('Zonas')}</b><span>{t('Inferência, Treinamento, Cluster GPU A e B')}</span></li>
            <li><b>{t('Leituras')}</b><span>{t('A cada 30 minutos, por zona e turno')}</span></li>
            <li><b>{t('Alertas')}</b><span>{t('Eficiência, uso das GPUs e leituras inconsistentes')}</span></li>
          </ul>
        </div>

        <small className="login-side-foot">{t('Projeto Integrador · SENAI · Análise e Desenvolvimento de Sistemas')}</small>
      </aside>

      <section className="login-main">
        <form className="login-form" onSubmit={submit} noValidate={false}>
          <div className="login-mobile-brand"><span className="brand-mark"><Cpu size={18} /></span><b>EcoFlow</b></div>
          <h1>{t('Entrar')}</h1>
          <p className="login-sub">{t('Use o e-mail e a senha cadastrados pelo administrador.')}</p>

          {motivo === 'inatividade' && !error && (
            <div className="form-info" role="status"><Info size={17} /><span>{t('Sua sessão foi encerrada por inatividade. Entre novamente.')}</span></div>
          )}

          {error && (
            <div className="form-error" role="alert"><AlertCircle size={17} /><span>{error}</span></div>
          )}

          <label className="login-field">
            <span>{t('E-mail')}</span>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder={t('nome@instituicao.com')}
              autoComplete="username"
              autoFocus={!form.email}
              aria-invalid={Boolean(error)}
              required
            />
          </label>

          <label className="login-field">
            <span>{t('Senha')}</span>
            <div className="password-field">
              <input
                type={show ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                onKeyUp={verificarCaps}
                onKeyDown={verificarCaps}
                onBlur={() => setCapsLock(false)}
                autoComplete="current-password"
                autoFocus={Boolean(form.email) && !form.password}
                aria-invalid={Boolean(error)}
                required
              />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? t('Ocultar senha') : t('Mostrar senha')} title={show ? t('Ocultar senha') : t('Mostrar senha')}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {capsLock && <small className="caps-warning">{t('Caps Lock está ativado.')}</small>}
          </label>

          <label className="remember">
            <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
            <span>{t('Lembrar meu e-mail neste computador')}</span>
          </label>

          <button className="primary-btn login-submit" disabled={loading}>
            {loading ? <><Loader2 size={16} className="spin" /> {t('Entrando…')}</> : t('Entrar')}
          </button>

          <p className="login-help">
            <Link to="/redefinir-senha">{t('Primeiro acesso ou esqueci a senha')}</Link>
            <small>{USE_MOCK ? t('Demonstração: admin@admin / admin123') : t('O código de acesso é gerado pelo administrador do painel.')}</small>
          </p>
        </form>
      </section>
    </main>
  )
}
