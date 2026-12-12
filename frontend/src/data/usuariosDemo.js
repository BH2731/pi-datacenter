// Modo demonstração: cadastro de funcionários guardado no navegador, imitando a API /usuarios.
// Atenção: aqui a senha fica em texto puro só para a demonstração funcionar sem backend.
// Na API real, a senha e o código ficam apenas como hash (BCrypt) no banco.
import { t } from '../i18n'

const CHAVE = 'nexus_demo_usuarios'
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const VALIDADE_HORAS = 48

const pad = (n) => String(n).padStart(2, '0')
const agoraIso = (mais = 0) => {
  const d = new Date(Date.now() + mais)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const erro = (msg) => new Error(t(msg))
const normalizar = (codigo) => String(codigo || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()

function ler() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE))
    if (Array.isArray(lista) && lista.length) return lista
  } catch { /* recria abaixo */ }
  const inicial = [{ id: 1, nome: 'Administrador', email: 'admin@admin', perfil: 'ADMIN', ativo: true, senha: 'admin123', codigo: null, codigoExpiraEm: null, criadoEm: agoraIso(), ultimoLoginEm: null }]
  salvar(inicial)
  return inicial
}
const salvar = (lista) => localStorage.setItem(CHAVE, JSON.stringify(lista))

const publico = (u) => ({
  id: u.id,
  nome: u.nome,
  email: u.email,
  perfil: u.perfil,
  ativo: u.ativo,
  aguardandoPrimeiroAcesso: Boolean(u.codigo) && !u.ultimoLoginEm,
  codigoExpiraEm: u.codigoExpiraEm,
  criadoEm: u.criadoEm,
  ultimoLoginEm: u.ultimoLoginEm,
})

function novoCodigo(u) {
  const bytes = crypto.getRandomValues(new Uint32Array(8))
  const c = [...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join('')
  u.codigo = `${c.slice(0, 4)}-${c.slice(4)}`
  u.codigoExpiraEm = agoraIso(VALIDADE_HORAS * 3600000)
  return { usuario: publico(u), codigo: u.codigo, expiraEm: u.codigoExpiraEm }
}

export const usuariosDemo = {
  login(email, senha) {
    const lista = ler()
    const u = lista.find((x) => x.email === String(email).trim().toLowerCase())
    if (!u || !u.ativo || !u.senha || u.senha !== senha) throw erro('E-mail ou senha inválidos')
    u.ultimoLoginEm = agoraIso()
    salvar(lista)
    return { id: u.id, name: u.nome, email: u.email, role: u.perfil }
  },
  alterarSenha(email, atual, nova) {
    const lista = ler()
    const u = lista.find((x) => x.email === email)
    if (!u || u.senha !== atual) throw erro('Senha atual incorreta')
    if (nova.length < 8) throw erro('A nova senha precisa ter pelo menos 8 caracteres')
    if (nova === atual) throw erro('A nova senha precisa ser diferente da atual')
    u.senha = nova
    salvar(lista)
  },
  listar: () => ler().map(publico).sort((a, b) => a.nome.localeCompare(b.nome)),
  criar({ nome, email, perfil }) {
    const lista = ler()
    const e = String(email || '').trim().toLowerCase()
    if (!String(nome || '').trim() || !e) throw erro('Informe nome e e-mail')
    if (!/^[^\s@]+@[^\s@]+$/.test(e)) throw erro('E-mail inválido')
    if (lista.some((x) => x.email === e)) throw erro('Já existe um usuário com este e-mail')
    const u = { id: Math.max(...lista.map((x) => x.id)) + 1, nome: nome.trim(), email: e, perfil: perfil || 'USUARIO', ativo: true, senha: null, criadoEm: agoraIso(), ultimoLoginEm: null }
    const resposta = novoCodigo(u)
    lista.push(u)
    salvar(lista)
    return resposta
  },
  atualizar(id, patch, emailLogado) {
    const lista = ler()
    const u = lista.find((x) => x.id === id)
    if (!u) throw erro('Usuário não encontrado')
    const eleMesmo = u.email === emailLogado
    if (patch.perfil && eleMesmo && patch.perfil !== 'ADMIN') throw erro('Você não pode remover o seu próprio acesso de administrador')
    if (patch.ativo === false && eleMesmo) throw erro('Você não pode desativar a sua própria conta')
    Object.assign(u, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== null)))
    if (patch.ativo === false) { u.codigo = null; u.codigoExpiraEm = null }
    salvar(lista)
    return publico(u)
  },
  gerarCodigo(id) {
    const lista = ler()
    const u = lista.find((x) => x.id === id)
    if (!u) throw erro('Usuário não encontrado')
    if (!u.ativo) throw erro('Reative o usuário antes de gerar um código')
    const resposta = novoCodigo(u)
    salvar(lista)
    return resposta
  },
  redefinir({ email, codigo, novaSenha }) {
    if (!novaSenha || novaSenha.length < 8) throw erro('A nova senha precisa ter pelo menos 8 caracteres')
    const lista = ler()
    const u = lista.find((x) => x.email === String(email).trim().toLowerCase())
    const valido = u && u.ativo && u.codigo && u.codigoExpiraEm > agoraIso() && normalizar(u.codigo) === normalizar(codigo)
    if (!valido) throw erro('Código inválido ou expirado. Peça um novo ao administrador')
    u.senha = novaSenha
    u.codigo = null
    u.codigoExpiraEm = null
    salvar(lista)
  },
}
