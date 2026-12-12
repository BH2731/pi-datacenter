import { createContext, useContext, useMemo, useState } from 'react'
import { api, limparSessao, SESSAO } from '../services/api'
import { t } from '../i18n'

const AuthContext = createContext(null)

const PERFIS = { ADMIN: 'Administrador', USUARIO: 'Usuário' }
const lerNumero = (chave) => Number(localStorage.getItem(chave) || 0) || null

function lerSessao() {
  const usuario = JSON.parse(localStorage.getItem(SESSAO.usuario) || 'null')
  const expira = Number(localStorage.getItem(SESSAO.expira) || 0)
  if (!usuario || (expira && Date.now() > expira)) {
    limparSessao()
    return null
  }
  return usuario
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(lerSessao)

  const value = useMemo(() => ({
    user: user && { ...user, perfil: t(PERFIS[user.role] || user.role) },
    isAdmin: user?.role === 'ADMIN',
    sessao: user ? { loginEm: lerNumero(SESSAO.loginEm), expiraEm: lerNumero(SESSAO.expira) } : null,
    async login(credenciais) {
      const data = await api.login(credenciais)
      localStorage.setItem(SESSAO.token, data.token)
      localStorage.setItem(SESSAO.usuario, JSON.stringify(data.user))
      localStorage.setItem(SESSAO.loginEm, String(Date.now()))
      if (data.expiresIn) localStorage.setItem(SESSAO.expira, String(Date.now() + data.expiresIn * 1000))
      setUser(data.user)
    },
    logout(motivo) {
      if (motivo) sessionStorage.setItem('nexus_motivo_saida', motivo)
      limparSessao()
      setUser(null)
    },
  }), [user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
