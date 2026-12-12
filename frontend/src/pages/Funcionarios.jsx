import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, KeyRound, Loader2, Search, UserPlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EmptyState, PageIntro, Panel } from '../components/UI'
import { dataHoraBr, fmt } from '../lib/format'
import { api } from '../services/api'
import { t } from '../i18n'

const PERFIS = [['USUARIO', 'Usuário'], ['ADMIN', 'Administrador']]

function situacao(u) {
  if (!u.ativo) return { tom: 'neutral', rotulo: 'Inativo' }
  if (u.aguardandoPrimeiroAcesso) return { tom: 'warning', rotulo: 'Aguardando primeiro acesso' }
  return { tom: 'good', rotulo: 'Ativo' }
}

/** Mostra o código gerado (uma única vez) com botão de copiar e as instruções para o funcionário. */
function CodigoGerado({ resultado, primeiroAcesso, onFechar }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    const texto = t('Acesse o painel EcoFlow, clique em "Primeiro acesso ou esqueci a senha" e use o e-mail {email} com o código {codigo}.', { email: resultado.usuario.email, codigo: resultado.codigo })
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch { /* sem permissão de área de transferência */ }
  }
  return (
    <section className="code-card" role="status">
      <button className="icon-btn code-close" onClick={onFechar} aria-label={t('Fechar')}><X size={16} /></button>
      <div className="code-head">
        <KeyRound size={20} />
        <div>
          <b>{primeiroAcesso ? t('Funcionário cadastrado') : t('Novo código de redefinição')}</b>
          <p>{t('Código de acesso de {nome} ({email})', { nome: resultado.usuario.nome, email: resultado.usuario.email })}</p>
        </div>
      </div>
      <div className="code-value">
        <code>{resultado.codigo}</code>
        <button className="secondary-btn" onClick={copiar}>{copiado ? <><Check size={15} /> {t('Copiado')}</> : <><Copy size={15} /> {t('Copiar mensagem')}</>}</button>
      </div>
      <ol className="code-steps">
        <li>{t('Envie o código ao funcionário (pessoalmente, por e-mail ou chat interno).')}</li>
        <li>{t('Na tela de login, ele clica em "Primeiro acesso ou esqueci a senha".')}</li>
        <li>{t('Informa o e-mail, o código e cria a própria senha.')}</li>
      </ol>
      <small>{t('Válido até {d}. Por segurança, este código não será mostrado de novo.', { d: dataHoraBr(resultado.expiraEm) })}</small>
    </section>
  )
}

export default function Funcionarios() {
  const { user } = useAuth()
  const [usuarios, setUsuarios] = useState(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(null) // null = fechado
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [ocupado, setOcupado] = useState(null)

  const carregar = () => api.listarUsuarios().then(setUsuarios).catch((e) => setErro(e.message))
  useEffect(() => { carregar() }, [])

  const filtrados = useMemo(() => (usuarios || []).filter((u) => `${u.nome} ${u.email}`.toLowerCase().includes(busca.toLowerCase())), [usuarios, busca])

  const cadastrar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    try {
      const r = await api.criarUsuario(form)
      setResultado({ ...r, primeiroAcesso: true })
      setForm(null)
      await carregar()
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  const acao = async (u, fn) => {
    setOcupado(u.id)
    setErro('')
    try {
      await fn()
      await carregar()
    } catch (err) {
      setErro(err.message)
    } finally {
      setOcupado(null)
    }
  }
  const gerarCodigo = (u) => acao(u, async () => setResultado({ ...(await api.gerarCodigoAcesso(u.id)), primeiroAcesso: false }))
  const alternarAtivo = (u) => {
    if (u.ativo && !window.confirm(t('Desativar {nome}? A pessoa não conseguirá mais entrar no painel.', { nome: u.nome }))) return
    acao(u, () => api.atualizarUsuario(u.id, { ativo: !u.ativo }))
  }
  const alterarPerfil = (u, perfil) => acao(u, () => api.atualizarUsuario(u.id, { perfil }))

  if (!usuarios && !erro) return <div className="loading-screen"><Loader2 size={18} className="spin" /> {t('Carregando funcionários…')}</div>

  const lista = usuarios || []
  const contar = (fn) => lista.filter(fn).length

  return <>
    <PageIntro
      title={t('Funcionários')}
      description={t('Cadastre quem pode acessar o painel e gere códigos para definir ou redefinir senhas.')}
      actions={!form && <button className="primary-btn" onClick={() => { setForm({ nome: '', email: '', perfil: 'USUARIO' }); setResultado(null) }}><UserPlus size={16} /> {t('Cadastrar funcionário')}</button>}
    />

    {erro && <div className="error-banner" role="alert">{erro}</div>}
    {resultado && <CodigoGerado resultado={resultado} primeiroAcesso={resultado.primeiroAcesso} onFechar={() => setResultado(null)} />}

    {form && (
      <Panel title={t('Novo funcionário')} subtitle={t('Depois de cadastrar, você recebe um código para a pessoa criar a própria senha.')} className="new-user-panel">
        <form className="new-user-form" onSubmit={cadastrar}>
          <label className="field">{t('Nome completo')}<input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required autoFocus /></label>
          <label className="field">{t('E-mail')}<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder={t('nome@instituicao.com')} required /></label>
          <label className="field">{t('Perfil de acesso')}
            <select value={form.perfil} onChange={(e) => setForm({ ...form, perfil: e.target.value })}>
              {PERFIS.map(([v, r]) => <option key={v} value={v}>{t(r)}</option>)}
            </select>
          </label>
          <div className="new-user-actions">
            <button type="button" className="secondary-btn" onClick={() => setForm(null)}>{t('Cancelar')}</button>
            <button className="primary-btn" disabled={enviando}>{enviando ? <><Loader2 size={15} className="spin" /> {t('Salvando…')}</> : t('Cadastrar')}</button>
          </div>
        </form>
        <p className="panel-note">{t('Administradores também podem cadastrar funcionários e alterar configurações de outros usuários.')}</p>
      </Panel>
    )}

    <div className="mini-stats">
      <div><span>{t('Cadastrados')}</span><b>{fmt(lista.length, 0)}</b></div>
      <div><span>{t('Ativos')}</span><b className="green">{fmt(contar((u) => u.ativo && !u.aguardandoPrimeiroAcesso), 0)}</b></div>
      <div><span>{t('Aguardando primeiro acesso')}</span><b className="text-warning">{fmt(contar((u) => u.ativo && u.aguardandoPrimeiroAcesso), 0)}</b></div>
      <div><span>{t('Inativos')}</span><b>{fmt(contar((u) => !u.ativo), 0)}</b></div>
    </div>

    <Panel>
      <div className="table-toolbar">
        <div className="search-field"><Search size={16} /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t('Buscar por nome ou e-mail')} aria-label={t('Buscar por nome ou e-mail')} /></div>
      </div>
      {filtrados.length === 0 ? (
        <EmptyState title={t('Nenhum funcionário encontrado')} text={busca ? t('Tente outro nome ou e-mail.') : undefined} />
      ) : (
        <div className="table-scroll">
          <table className="data-table users-table">
            <thead><tr><th>{t('Funcionário')}</th><th>{t('Perfil')}</th><th>{t('Situação')}</th><th>{t('Último acesso')}</th><th className="num">{t('Ações')}</th></tr></thead>
            <tbody>
              {filtrados.map((u) => {
                const s = situacao(u)
                const eu = u.email === user?.email
                return (
                  <tr key={u.id} className={ocupado === u.id ? 'is-stale' : ''}>
                    <td>
                      <div className="user-cell">
                        <span className="user-avatar">{u.nome.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
                        <div><b>{u.nome}{eu && <small className="you-tag">{t('você')}</small>}</b><small className="cell-sub">{u.email}</small></div>
                      </div>
                    </td>
                    <td>
                      <select className="inline-select" value={u.perfil} disabled={eu || !u.ativo} onChange={(e) => alterarPerfil(u, e.target.value)} aria-label={t('Perfil de {nome}', { nome: u.nome })}>
                        {PERFIS.map(([v, r]) => <option key={v} value={v}>{t(r)}</option>)}
                      </select>
                    </td>
                    <td>
                      <span className={`pill pill-${s.tom}`}><i />{t(s.rotulo)}</span>
                      {u.aguardandoPrimeiroAcesso && u.ativo && u.codigoExpiraEm && <small className="cell-sub">{t('Código válido até {d}', { d: dataHoraBr(u.codigoExpiraEm) })}</small>}
                    </td>
                    <td className="nowrap">{u.ultimoLoginEm ? dataHoraBr(u.ultimoLoginEm) : <span className="muted">{t('Nunca entrou')}</span>}</td>
                    <td className="num">
                      <div className="row-actions">
                        <button className="secondary-btn small" disabled={!u.ativo} onClick={() => gerarCodigo(u)} title={t('Gera um código para a pessoa definir uma nova senha')}>
                          <KeyRound size={14} /> {u.aguardandoPrimeiroAcesso ? t('Novo código') : t('Redefinir senha')}
                        </button>
                        <button className={`secondary-btn small ${u.ativo ? 'danger' : ''}`} disabled={eu} onClick={() => alternarAtivo(u)}>
                          {u.ativo ? t('Desativar') : t('Reativar')}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  </>
}
