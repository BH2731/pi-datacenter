import { montarCatalogo } from '../lib/catalogo'
import { aplicarFiltros, paraQueryString } from '../lib/filtros'
import { t } from '../i18n'
import { usuariosDemo } from '../data/usuariosDemo'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080/api').replace(/\/$/, '')
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export const SESSAO = { token: 'nexus_token', usuario: 'nexus_user', expira: 'nexus_expira', loginEm: 'nexus_login_em' }

export function limparSessao() {
  Object.values(SESSAO).forEach((chave) => localStorage.removeItem(chave))
}

async function request(path, options = {}) {
  const token = localStorage.getItem(SESSAO.token)
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new Error(t('Não foi possível conectar à API. Verifique se o backend está no ar.'))
  }

  // Token vencido ou inválido: volta para o login
  if (response.status === 401 && !path.startsWith('/auth/')) {
    limparSessao()
    window.location.assign('/login')
    throw new Error(t('Sessão expirada. Entre novamente.'))
  }
  if (!response.ok) {
    const corpo = await response.json().catch(() => ({}))
    throw new Error(t(corpo.message || corpo.detail || 'Erro {n} ao consultar a API.', { n: response.status }))
  }
  return response.status === 204 ? null : response.json()
}

// Carrega o conjunto de demonstração só quando necessário (fica fora do pacote principal)
const demo = () => import('../data/demo.js')
const espera = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

/** "2026-05-16T03:30:00" -> { inicio: "2026-02-01", fim: "2026-05-16", ultimaMedicao: "2026-05-16T03:30:00" } */
function normalizarPeriodo(p) {
  if (!p?.inicio || !p?.fim) throw new Error(t('Ainda não há medições cadastradas no banco.'))
  return { inicio: p.inicio.slice(0, 10), fim: p.fim.slice(0, 10), ultimaMedicao: p.fim, total: p.totalMedicoes }
}

export const api = {
  async login(credenciais) {
    if (!USE_MOCK) return request('/auth/login', { method: 'POST', body: JSON.stringify(credenciais) })
    await espera(400)
    if (!credenciais.email || !credenciais.password) throw new Error(t('Informe e-mail e senha.'))
    return { token: 'demo-token', tokenType: 'Bearer', expiresIn: 28800, user: usuariosDemo.login(credenciais.email, credenciais.password) }
  },

  /** Troca a senha do usuário logado. */
  async alterarSenha({ senhaAtual, novaSenha }) {
    if (!USE_MOCK) return request('/auth/alterar-senha', { method: 'POST', body: JSON.stringify({ senhaAtual, novaSenha }) })
    await espera(400)
    const logado = JSON.parse(localStorage.getItem(SESSAO.usuario) || '{}')
    usuariosDemo.alterarSenha(logado.email, senhaAtual, novaSenha)
    return null
  },

  /** Público: primeiro acesso ou redefinição com o código gerado pelo administrador. */
  async redefinirSenha({ email, codigo, novaSenha }) {
    if (!USE_MOCK) return request('/auth/redefinir-senha', { method: 'POST', body: JSON.stringify({ email, codigo, novaSenha }) })
    await espera(400)
    return usuariosDemo.redefinir({ email, codigo, novaSenha })
  },

  // ---------- Funcionários (somente administrador) ----------
  async listarUsuarios() {
    if (!USE_MOCK) return request('/usuarios')
    await espera(200)
    return usuariosDemo.listar()
  },
  /** Retorna { usuario, codigo, expiraEm }. */
  async criarUsuario(dados) {
    if (!USE_MOCK) return request('/usuarios', { method: 'POST', body: JSON.stringify(dados) })
    await espera(300)
    return usuariosDemo.criar(dados)
  },
  async atualizarUsuario(id, patch) {
    if (!USE_MOCK) return request(`/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
    await espera(200)
    const logado = JSON.parse(localStorage.getItem(SESSAO.usuario) || '{}')
    return usuariosDemo.atualizar(id, patch, logado.email)
  },
  /** Novo código de redefinição. Retorna { usuario, codigo, expiraEm }. */
  async gerarCodigoAcesso(id) {
    if (!USE_MOCK) return request(`/usuarios/${id}/codigo-acesso`, { method: 'POST' })
    await espera(300)
    return usuariosDemo.gerarCodigo(id)
  },

  /** Zonas, turnos, status e parâmetros de sustentabilidade. */
  async getCatalogo() {
    if (USE_MOCK) {
      const d = await demo()
      return montarCatalogo({ zonas: d.zonas, turnos: d.turnos, status: d.status, parametros: d.parametros })
    }
    const [zonas, turnos, status, parametros] = await Promise.all([
      request('/zonas'),
      request('/turnos'),
      request('/status-eficiencia'),
      request('/parametros-sustentabilidade'),
    ])
    return montarCatalogo({ zonas, turnos, status, parametros })
  },

  /** Primeira e última data com medições. */
  async getPeriodo() {
    if (USE_MOCK) return normalizarPeriodo((await demo()).periodo)
    return normalizarPeriodo(await request('/medicoes/periodo'))
  },

  /** Medições filtradas. `params` vem de resolverFiltros() (lib/filtros.js). */
  async getMedicoes(params) {
    if (USE_MOCK) {
      const d = await demo()
      await espera()
      return aplicarFiltros(d.medicoes, params)
    }
    return request(`/medicoes?${paraQueryString(params)}`)
  },
}

export { API_URL, USE_MOCK }
