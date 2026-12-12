import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Check, Cpu, Loader2 } from 'lucide-react'
import { api } from '../services/api'
import { t } from '../i18n'

/** Público: o funcionário cria (primeiro acesso) ou redefine a senha com o código recebido do administrador. */
export default function RedefinirSenha() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', codigo: '', nova: '', confirmar: '' })
  const [estado, setEstado] = useState({ enviando: false, erro: '', ok: false })
  const set = (campo) => (e) => {
    setForm({ ...form, [campo]: campo === 'codigo' ? e.target.value.toUpperCase() : e.target.value })
    if (estado.erro) setEstado((s) => ({ ...s, erro: '' }))
  }

  const enviar = async (e) => {
    e.preventDefault()
    if (form.nova.length < 8) return setEstado({ enviando: false, ok: false, erro: t('A nova senha precisa ter pelo menos 8 caracteres') })
    if (form.nova !== form.confirmar) return setEstado({ enviando: false, ok: false, erro: t('A confirmação não confere com a nova senha.') })
    setEstado({ enviando: true, erro: '', ok: false })
    try {
      await api.redefinirSenha({ email: form.email.trim(), codigo: form.codigo, novaSenha: form.nova })
      setEstado({ enviando: false, erro: '', ok: true })
    } catch (err) {
      setEstado({ enviando: false, ok: false, erro: err.message })
    }
  }

  return (
    <main className="login-page solo">
      <section className="login-main">
        <div className="login-form">
          <div className="login-solo-brand"><span className="brand-mark"><Cpu size={18} /></span><b>EcoFlow</b></div>

          {estado.ok ? (
            <div className="reset-done">
              <span className="reset-icon"><Check size={22} /></span>
              <h1>{t('Senha definida')}</h1>
              <p className="login-sub">{t('Pronto! Agora entre com o seu e-mail e a nova senha.')}</p>
              <button className="primary-btn login-submit" onClick={() => navigate('/login', { state: { email: form.email.trim() } })}>{t('Ir para o login')}</button>
            </div>
          ) : (
            <form onSubmit={enviar}>
              <h1>{t('Primeiro acesso ou nova senha')}</h1>
              <p className="login-sub">{t('Use o código que o administrador enviou para você criar a sua senha.')}</p>

              {estado.erro && <div className="form-error" role="alert"><AlertCircle size={17} /><span>{estado.erro}</span></div>}

              <label className="login-field"><span>{t('E-mail')}</span>
                <input type="email" value={form.email} onChange={set('email')} placeholder={t('nome@instituicao.com')} autoComplete="username" required autoFocus />
              </label>
              <label className="login-field"><span>{t('Código de acesso')}</span>
                <input className="code-input" value={form.codigo} onChange={set('codigo')} placeholder="XXXX-XXXX" autoComplete="one-time-code" maxLength={9} required />
              </label>
              <label className="login-field"><span>{t('Nova senha')}</span>
                <input type="password" value={form.nova} onChange={set('nova')} autoComplete="new-password" minLength={8} required />
              </label>
              <label className="login-field"><span>{t('Confirmar nova senha')}</span>
                <input type="password" value={form.confirmar} onChange={set('confirmar')} autoComplete="new-password" required />
              </label>
              <p className="field-hint">{t('Use pelo menos 8 caracteres, misturando letras e números.')}</p>

              <button className="primary-btn login-submit" disabled={estado.enviando}>
                {estado.enviando ? <><Loader2 size={16} className="spin" /> {t('Salvando…')}</> : t('Definir senha')}
              </button>
              <p className="login-help"><Link to="/login" className="back-link"><ArrowLeft size={14} /> {t('Voltar para o login')}</Link></p>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}
