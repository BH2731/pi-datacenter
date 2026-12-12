import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Accessibility, Bell, Check, Database, Loader2, LogOut, Monitor, Moon, RotateCcw, Save, Shield, Sun, User } from 'lucide-react'
import { CONFIG_PADRAO, normalizarConfig, useMonitor } from '../context/MonitorContext'
import { PREFERENCIAS_PADRAO, usePreferences } from '../context/PreferencesContext'
import { useAuth } from '../context/AuthContext'
import { PageIntro, Panel, SeverityPill } from '../components/UI'
import { gerarAlertas, SEVERIDADES, TIPOS_ALERTA } from '../lib/alertas'
import { PERIODOS } from '../lib/filtros'
import { dataHoraBr, fmt } from '../lib/format'
import { api } from '../services/api'
import { IDIOMAS, t } from '../i18n'

const ABAS = [
  { id: 'notificacoes', rotulo: 'Notificações', icone: Bell },
  { id: 'dados', rotulo: 'Dados e atualização', icone: Database },
  { id: 'acessibilidade', rotulo: 'Acessibilidade', icone: Accessibility },
  { id: 'seguranca', rotulo: 'Segurança', icone: Shield },
  { id: 'perfil', rotulo: 'Perfil', icone: User },
]

const REGRAS_INFO = {
  critico: { texto: 'Medição classificada como "Crítico" pela análise de eficiência.' },
  eficienciaEnergetica: { texto: 'Eficiência energética abaixo do limite.', unidade: '%', sinal: 'abaixo de' },
  eficienciaHidrica: { texto: 'Eficiência hídrica abaixo do limite.', unidade: '%', sinal: 'abaixo de' },
  utilizacaoGpu: { texto: 'Utilização das GPUs igual ou acima do limite.', unidade: '%', sinal: 'a partir de' },
  inconsistencia: { texto: 'GPUs + refrigeração acima do consumo total, ou água reaproveitada acima da consumida.' },
}

const INTERVALOS = [[0, 'Desligada'], [30, '30 segundos'], [60, '1 minuto'], [300, '5 minutos']]
const JANELAS = [1, 3, 7, 14]
const INATIVIDADE = [[0, 'Nunca'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora']]

const pad = (n) => String(n).padStart(2, '0')
const isoLocal = (ms) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function Switch({ checked, onChange, rotulo, disabled }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden="true" />
      <span className="sr-only">{rotulo}</span>
    </label>
  )
}

/** Linha de configuração: título e descrição à esquerda, controle à direita. */
function Opcao({ titulo, descricao, children }) {
  return (
    <div className="setting-row">
      <div className="setting-copy"><b>{titulo}</b>{descricao && <p>{descricao}</p>}</div>
      <div className="setting-control">{children}</div>
    </div>
  )
}

// ---------- Abas ----------

function AbaNotificacoes({ rascunho, setRascunho }) {
  const { medicoes, catalogo } = useMonitor()
  const n = rascunho.notificacoes
  const setN = (patch) => setRascunho((c) => ({ ...c, notificacoes: { ...c.notificacoes, ...patch } }))
  const setRegra = (tipo, patch) => setRascunho((c) => ({ ...c, regras: { ...c.regras, [tipo]: { ...c.regras[tipo], ...patch } } }))
  const previa = gerarAlertas(medicoes, rascunho.regras, catalogo).reduce((c, a) => ({ ...c, [a.tipo]: (c[a.tipo] || 0) + 1 }), {})

  const suportaNavegador = 'Notification' in window
  const [permissao, setPermissao] = useState(suportaNavegador ? Notification.permission : 'unsupported')
  const alternarNavegador = async (ativo) => {
    if (ativo && permissao !== 'granted') {
      const p = await Notification.requestPermission()
      setPermissao(p)
      if (p !== 'granted') return
    }
    setN({ navegador: ativo })
  }
  const alternarSeveridade = (s) => setN({ severidades: n.severidades.includes(s) ? n.severidades.filter((x) => x !== s) : [...n.severidades, s] })

  return <>
    <Panel title={t('Como avisar')} subtitle={t('Onde os alertas novos aparecem para você.')}>
      <Opcao titulo={t('Avisos na tela')} descricao={t('Mostra um aviso no canto da tela quando chegam alertas novos.')}>
        <Switch checked={n.avisosNaTela} onChange={(v) => setN({ avisosNaTela: v })} rotulo={t('Avisos na tela')} />
      </Opcao>
      <Opcao titulo={t('Notificações do navegador')} descricao={
        !suportaNavegador ? t('Este navegador não oferece notificações.')
          : permissao === 'denied' ? t('Bloqueadas no navegador. Libere nas permissões do site para ativar.')
            : t('Avisa mesmo com a aba do painel em segundo plano.')
      }>
        <Switch checked={n.navegador && permissao === 'granted'} disabled={!suportaNavegador || permissao === 'denied'} onChange={alternarNavegador} rotulo={t('Notificações do navegador')} />
      </Opcao>
      <Opcao titulo={t('Severidades que geram aviso')} descricao={t('Os demais continuam na lista de alertas e no sino.')}>
        <div className="toggle-group">
          {Object.entries(SEVERIDADES).map(([valor, s]) => (
            <button type="button" key={valor} className={`toggle ${n.severidades.includes(valor) ? 'is-on' : ''}`} aria-pressed={n.severidades.includes(valor)} onClick={() => alternarSeveridade(valor)}>
              {n.severidades.includes(valor) && <Check size={14} />} {t(s.rotulo)}
            </button>
          ))}
        </div>
      </Opcao>
      <Opcao titulo={t('Período do sino')} descricao={t('Quantos dias de dados recentes o sino de notificações considera.')}>
        <select value={n.janelaDias} onChange={(e) => setN({ janelaDias: Number(e.target.value) })}>
          {JANELAS.map((d) => <option key={d} value={d}>{d === 1 ? t('Último dia') : t('Últimos {n} dias', { n: d })}</option>)}
        </select>
      </Opcao>
    </Panel>

    <Panel title={t('Regras de alerta')} subtitle={t('A prévia mostra quantos alertas cada regra gera no período filtrado atual.')}>
      <ul className="rule-list">
        {Object.entries(TIPOS_ALERTA).map(([tipo, tp]) => {
          const regra = rascunho.regras[tipo]
          const d = REGRAS_INFO[tipo]
          return (
            <li key={tipo} className={regra.ativo ? '' : 'is-off'}>
              <Switch checked={regra.ativo} onChange={(v) => setRegra(tipo, { ativo: v })} rotulo={`${t('Ativar regra')} ${t(tp.rotulo)}`} />
              <div className="rule-copy">
                <div><b>{t(tp.rotulo)}</b> <SeverityPill severidade={tp.severidade} /></div>
                <p>{t(d.texto)}</p>
              </div>
              {'limite' in regra ? (
                <label className="rule-limit">
                  <span>{t(d.sinal)}</span>
                  <input type="number" min="0" max="100" step="1" value={regra.limite} disabled={!regra.ativo} onChange={(e) => setRegra(tipo, { limite: Number(e.target.value) })} />
                  <span>{d.unidade}</span>
                </label>
              ) : <span />}
              <span className="rule-preview">{regra.ativo ? t('{n} alertas', { n: fmt(previa[tipo] || 0, 0) }) : t('Desativada')}</span>
            </li>
          )
        })}
      </ul>
    </Panel>
  </>
}

function AbaDados({ rascunho, setRascunho }) {
  const set = (campo) => (e) => setRascunho((c) => ({ ...c, [campo]: e.target.value === '' ? '' : Number.isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value) }))
  return (
    <Panel title={t('Dados e atualização')} subtitle={t('Como o painel busca e exibe as medições.')}>
      <Opcao titulo={t('Atualização automática')} descricao={t('A cada atualização, alertas novos aparecem no sino e como aviso.')}>
        <select value={rascunho.intervalo} onChange={set('intervalo')}>
          {INTERVALOS.map(([v, r]) => <option key={v} value={v}>{t(r)}</option>)}
        </select>
      </Opcao>
      <Opcao titulo={t('Período padrão dos filtros')} descricao={t('Usado ao entrar no painel e ao clicar em "Limpar tudo".')}>
        <select value={rascunho.periodoPadrao} onChange={(e) => setRascunho((c) => ({ ...c, periodoPadrao: e.target.value }))}>
          {PERIODOS.filter((p) => p.valor !== 'custom').map((p) => <option key={p.valor} value={p.valor}>{t(p.rotulo)}</option>)}
        </select>
      </Opcao>
      <Opcao titulo={t('Linhas por página')} descricao={t('Quantidade inicial de linhas na tabela de medições.')}>
        <select value={rascunho.tamanhoPagina} onChange={set('tamanhoPagina')}>
          {[25, 50, 100].map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </Opcao>
    </Panel>
  )
}

function AbaAcessibilidade() {
  const { prefs, alterar } = usePreferences()
  const temas = [
    { valor: 'claro', rotulo: 'Claro', icone: Sun },
    { valor: 'escuro', rotulo: 'Escuro', icone: Moon },
    { valor: 'sistema', rotulo: 'Automático', icone: Monitor, dica: 'Segue o sistema' },
  ]
  const tamanhos = [
    { valor: 'padrao', rotulo: 'Padrão', classe: 'a-sm' },
    { valor: 'grande', rotulo: 'Grande', classe: 'a-md' },
    { valor: 'maior', rotulo: 'Maior', classe: 'a-lg' },
  ]
  return <>
    <Panel title={t('Aparência')} subtitle={t('As mudanças desta aba valem na hora e ficam salvas neste navegador.')}>
      <Opcao titulo={t('Tema')}>
        <div className="theme-options" role="radiogroup" aria-label={t('Tema')}>
          {temas.map(({ valor, rotulo, icone: Icone, dica }) => (
            <button type="button" key={valor} role="radio" aria-checked={prefs.tema === valor} className={`theme-card ${prefs.tema === valor ? 'is-selected' : ''}`} onClick={() => alterar({ tema: valor })}>
              <span className={`theme-preview preview-${valor}`} aria-hidden="true"><i /><i /><i /></span>
              <span className="theme-label"><Icone size={15} /> {t(rotulo)}</span>
              {dica && <small>{t(dica)}</small>}
            </button>
          ))}
        </div>
      </Opcao>
      <Opcao titulo={t('Idioma')} descricao={t('Textos da interface, datas e números.')}>
        <select value={prefs.idioma} onChange={(e) => alterar({ idioma: e.target.value })} aria-label={t('Idioma')}>
          {IDIOMAS.map((i) => <option key={i.valor} value={i.valor}>{i.rotulo}</option>)}
        </select>
      </Opcao>
    </Panel>

    <Panel title={t('Leitura e movimento')}>
      <Opcao titulo={t('Tamanho do texto')} descricao={t('Aumenta textos, botões e espaçamentos de todo o painel.')}>
        <div className="toggle-group" role="radiogroup" aria-label={t('Tamanho do texto')}>
          {tamanhos.map((tm) => (
            <button type="button" key={tm.valor} role="radio" aria-checked={prefs.texto === tm.valor} className={`toggle ${prefs.texto === tm.valor ? 'is-on' : ''}`} onClick={() => alterar({ texto: tm.valor })}>
              <span className={tm.classe}>Aa</span> {t(tm.rotulo)}
            </button>
          ))}
        </div>
      </Opcao>
      <Opcao titulo={t('Alto contraste')} descricao={t('Textos mais escuros, bordas mais fortes e foco mais visível.')}>
        <Switch checked={prefs.altoContraste} onChange={(v) => alterar({ altoContraste: v })} rotulo={t('Alto contraste')} />
      </Opcao>
      <Opcao titulo={t('Reduzir animações')} descricao={t('Desliga transições, animações dos gráficos e efeitos de movimento.')}>
        <Switch checked={prefs.reduzirMovimento} onChange={(v) => alterar({ reduzirMovimento: v })} rotulo={t('Reduzir animações')} />
      </Opcao>
      <div className="panel-actions">
        <button type="button" className="secondary-btn" onClick={() => alterar(PREFERENCIAS_PADRAO)}><RotateCcw size={15} /> {t('Restaurar aparência padrão')}</button>
      </div>
    </Panel>
  </>
}

function AlterarSenha() {
  const [form, setForm] = useState({ atual: '', nova: '', confirmar: '' })
  const [estado, setEstado] = useState({ enviando: false, erro: '', ok: false })
  const set = (campo) => (e) => { setForm({ ...form, [campo]: e.target.value }); setEstado((s) => ({ ...s, erro: '', ok: false })) }
  const forca = form.nova.length === 0 ? null : form.nova.length < 8 ? 'fraca' : /[A-Za-z]/.test(form.nova) && /\d/.test(form.nova) && form.nova.length >= 10 ? 'boa' : 'media'

  const enviar = async (e) => {
    e.preventDefault()
    if (form.nova.length < 8) return setEstado({ enviando: false, ok: false, erro: t('A nova senha precisa ter pelo menos 8 caracteres') })
    if (form.nova !== form.confirmar) return setEstado({ enviando: false, ok: false, erro: t('A confirmação não confere com a nova senha.') })
    setEstado({ enviando: true, erro: '', ok: false })
    try {
      await api.alterarSenha({ senhaAtual: form.atual, novaSenha: form.nova })
      setForm({ atual: '', nova: '', confirmar: '' })
      setEstado({ enviando: false, erro: '', ok: true })
    } catch (err) {
      setEstado({ enviando: false, ok: false, erro: err.message })
    }
  }

  return (
    <Panel title={t('Alterar senha')} subtitle={t('Use pelo menos 8 caracteres, misturando letras e números.')}>
      <form className="form-body password-form" onSubmit={enviar}>
        <label className="field">{t('Senha atual')}<input type="password" autoComplete="current-password" value={form.atual} onChange={set('atual')} required /></label>
        <label className="field">
          {t('Nova senha')}
          <input type="password" autoComplete="new-password" value={form.nova} onChange={set('nova')} required minLength={8} />
          {forca && (
            <span className={`strength strength-${forca}`}>
              <i /><i /><i />
              <small>{t({ fraca: 'Fraca', media: 'Razoável', boa: 'Boa' }[forca])}</small>
            </span>
          )}
        </label>
        <label className="field">{t('Confirmar nova senha')}<input type="password" autoComplete="new-password" value={form.confirmar} onChange={set('confirmar')} required /></label>
        {estado.erro && <p className="form-error inline-msg" role="alert">{estado.erro}</p>}
        {estado.ok && <p className="form-success" role="status"><Check size={16} /> {t('Senha alterada com sucesso.')}</p>}
        <div><button className="primary-btn" disabled={estado.enviando}>{estado.enviando ? <><Loader2 size={15} className="spin" /> {t('Salvando…')}</> : t('Alterar senha')}</button></div>
      </form>
    </Panel>
  )
}

function AbaSeguranca({ rascunho, setRascunho }) {
  const { sessao, logout } = useAuth()
  return <>
    <Panel title={t('Sessão')} subtitle={t('Informações do acesso atual neste navegador.')}>
      <dl className="info-list">
        <div><dt>{t('Entrou em')}</dt><dd>{sessao?.loginEm ? dataHoraBr(isoLocal(sessao.loginEm)) : '—'}</dd></div>
        <div><dt>{t('A sessão expira em')}</dt><dd>{sessao?.expiraEm ? dataHoraBr(isoLocal(sessao.expiraEm)) : '—'}</dd></div>
      </dl>
      <Opcao titulo={t('Sair por inatividade')} descricao={t('Encerra a sessão se o painel ficar sem uso por esse tempo.')}>
        <select value={rascunho.inatividadeMin} onChange={(e) => setRascunho((c) => ({ ...c, inatividadeMin: Number(e.target.value) }))}>
          {INATIVIDADE.map(([v, r]) => <option key={v} value={v}>{t(r)}</option>)}
        </select>
      </Opcao>
      <div className="panel-actions">
        <button type="button" className="secondary-btn danger" onClick={() => logout()}><LogOut size={15} /> {t('Sair agora')}</button>
      </div>
    </Panel>
    <AlterarSenha />
  </>
}

function AbaPerfil() {
  const { user } = useAuth()
  const { lidos, limparLidos, salvarConfig } = useMonitor()
  const { alterar } = usePreferences()
  const iniciais = user?.name?.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const [feito, setFeito] = useState('')

  const restaurarTudo = () => {
    if (!window.confirm(t('Restaurar todas as configurações deste navegador para o padrão?'))) return
    salvarConfig(CONFIG_PADRAO)
    limparLidos()
    localStorage.removeItem('nexus_email_lembrado')
    alterar(PREFERENCIAS_PADRAO)
  }

  return <>
    <Panel title={t('Conta')}>
      <div className="profile-card">
        <span className="profile-avatar">{iniciais}</span>
        <div>
          <b>{user?.name}</b>
          <p>{user?.email}</p>
          <span className="pill pill-neutral">{user?.perfil}</span>
        </div>
      </div>
      <p className="panel-note">{t('Nome, e-mail e perfil de acesso são definidos pelo administrador do sistema.')}</p>
    </Panel>

    <Panel title={t('Dados salvos neste navegador')} subtitle={t('Preferências e marcações ficam só neste computador.')}>
      <Opcao titulo={t('Alertas marcados como lidos')} descricao={t('{n} alertas marcados como lidos.', { n: fmt(lidos.size, 0) })}>
        <button type="button" className="secondary-btn" disabled={!lidos.size} onClick={() => { limparLidos(); setFeito('lidos') }}>
          {feito === 'lidos' ? <><Check size={15} /> {t('Feito')}</> : t('Marcar todos como não lidos')}
        </button>
      </Opcao>
      <Opcao titulo={t('Restaurar padrões')} descricao={t('Volta notificações, dados, acessibilidade e segurança às opções iniciais.')}>
        <button type="button" className="secondary-btn danger" onClick={restaurarTudo}><RotateCcw size={15} /> {t('Restaurar tudo')}</button>
      </Opcao>
    </Panel>
  </>
}

// ---------- Página ----------

export default function Settings() {
  const { config, salvarConfig } = useMonitor()
  const location = useLocation()
  const navigate = useNavigate()
  const aba = ABAS.some((a) => a.id === location.hash.slice(1)) ? location.hash.slice(1) : 'notificacoes'
  const [rascunho, setRascunho] = useState(config)
  const [salvo, setSalvo] = useState(false)

  useEffect(() => setRascunho(config), [config])

  const alterado = JSON.stringify(normalizarConfig(rascunho)) !== JSON.stringify(config)
  const salvar = () => {
    salvarConfig(rascunho)
    setSalvo(true)
    setTimeout(() => setSalvo(false), 2500)
  }
  const usaRascunho = ['notificacoes', 'dados', 'seguranca'].includes(aba)
  const Aba = { notificacoes: AbaNotificacoes, dados: AbaDados, acessibilidade: AbaAcessibilidade, seguranca: AbaSeguranca, perfil: AbaPerfil }[aba]

  return <>
    <PageIntro title={t('Configurações')} description={t('Notificações, dados, acessibilidade, segurança e perfil.')} />
    <div className="settings-layout">
      <nav className="settings-nav" aria-label={t('Seções das configurações')}>
        {ABAS.map(({ id, rotulo, icone: Icone }) => (
          <button key={id} className={aba === id ? 'active' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => navigate(`#${id}`, { replace: true })}>
            <Icone size={17} /> {t(rotulo)}
          </button>
        ))}
      </nav>

      <div className="settings-stack">
        <Aba rascunho={rascunho} setRascunho={setRascunho} />

        {usaRascunho && (alterado || salvo) && (
          <div className="save-bar" role="region" aria-label={t('Alterações')}>
            {salvo && !alterado ? (
              <span className="save-ok"><Check size={16} /> {t('Configurações salvas.')}</span>
            ) : <>
              <span>{t('Você tem alterações não salvas.')}</span>
              <button type="button" className="secondary-btn" onClick={() => setRascunho(config)}>{t('Descartar')}</button>
              <button type="button" className="primary-btn" onClick={salvar}><Save size={16} /> {t('Salvar')}</button>
            </>}
          </div>
        )}
      </div>
    </div>
  </>
}
