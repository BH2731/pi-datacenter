import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, ChevronLeft, Cpu, Leaf, LayoutDashboard, LogOut, Menu, RefreshCw, Settings, Table2, Users, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useMonitor } from '../context/MonitorContext'
import { USE_MOCK } from '../services/api'
import { dataHoraBr } from '../lib/format'
import { t } from '../i18n'
import NotificationBell from './NotificationBell'

const navItems = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard },
  { to: '/medicoes', label: 'Medições', icon: Table2 },
  { to: '/alertas', label: 'Alertas', icon: Bell, badge: true },
  { to: '/sustentabilidade', label: 'Sustentabilidade', icon: Leaf },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
]
const adminItems = [{ to: '/funcionarios', label: 'Funcionários', icon: Users }]

const EVENTOS_ATIVIDADE = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart']

/** Encerra a sessão depois de X minutos sem interação (Configurações > Segurança). */
function useSaidaPorInatividade(minutos, logout) {
  useEffect(() => {
    if (!minutos) return
    let timer
    const reiniciar = () => {
      clearTimeout(timer)
      timer = setTimeout(() => logout('inatividade'), minutos * 60000)
    }
    EVENTOS_ATIVIDADE.forEach((e) => window.addEventListener(e, reiniciar, { passive: true }))
    reiniciar()
    return () => {
      clearTimeout(timer)
      EVENTOS_ATIVIDADE.forEach((e) => window.removeEventListener(e, reiniciar))
    }
  }, [minutos, logout])
}

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const { user, logout, isAdmin } = useAuth()
  const { naoLidas, periodoDados, atualizar, carregando, erro, config } = useMonitor()
  const location = useLocation()
  useSaidaPorInatividade(config.inatividadeMin, logout)

  const current = t([...navItems, ...adminItems].find((item) => item.to === location.pathname)?.label || 'Visão geral')
  const initials = user?.name?.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const pendentes = naoLidas.filter((a) => a.severidade !== 'info').length

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#conteudo">{t('Pular para o conteúdo')}</a>
      <button className="mobile-menu" onClick={() => setOpen(true)} aria-label={t('Abrir menu')}><Menu size={20} /></button>
      {open && <button className="nav-backdrop" onClick={() => setOpen(false)} aria-label={t('Fechar menu')} />}

      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark"><Cpu size={18} /></span>
          <span className="brand-copy"><b>EcoFlow</b><small>{t('Datacenter de IA')}</small></span>
          <button className="mobile-close" onClick={() => setOpen(false)} aria-label={t('Fechar menu')}><X size={20} /></button>
        </div>

        <nav aria-label={t('Menu principal')}>
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} title={collapsed ? t(label) : undefined}>
              <Icon size={18} /><span>{t(label)}</span>{badge && pendentes > 0 && <em>{pendentes > 99 ? '99+' : pendentes}</em>}
            </NavLink>
          ))}
          {isAdmin && <>
            <span className="nav-caption">{t('Administração')}</span>
            {adminItems.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)} title={collapsed ? t(label) : undefined}>
                <Icon size={18} /><span>{t(label)}</span>
              </NavLink>
            ))}
          </>}
        </nav>

        <div className="sidebar-bottom">
          <div className={`system-status ${erro ? 'is-error' : ''}`}>
            <i />
            <span>
              <b>{erro ? t('Falha na conexão') : USE_MOCK ? t('Dados de demonstração') : t('API conectada')}</b>
              <small>{periodoDados ? t('Última medição {d}', { d: dataHoraBr(periodoDados.ultimaMedicao) }) : t('Carregando…')}</small>
            </span>
          </div>
          <button className="logout" onClick={() => logout()} title={collapsed ? t('Sair') : undefined}><LogOut size={18} /><span>{t('Sair')}</span></button>
        </div>

        <button className="collapse-btn" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? t('Expandir menu') : t('Recolher menu')}><ChevronLeft size={15} /></button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">{t('Monitoramento')} / <b>{current}</b></div>
          <div className="top-actions">
            <button className="icon-btn" onClick={atualizar} aria-label={t('Atualizar dados')} title={t('Atualizar dados')}><RefreshCw size={17} className={carregando ? 'spin' : ''} /></button>
            <NotificationBell />
            <div className="user-chip">
              <span>{initials}</span>
              <div><b>{user?.name}</b><small>{user?.perfil}</small></div>
            </div>
          </div>
        </header>
        <div className="page-content" id="conteudo" tabIndex={-1}>
          {erro && <div className="error-banner" role="alert"><b>{t('Não foi possível carregar os dados.')}</b> {erro}</div>}
          <Outlet />
        </div>
      </main>
    </div>
  )
}
