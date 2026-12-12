import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../services/api'
import { useToast } from './ToastContext'
import { FILTROS_PADRAO, resolverFiltros } from '../lib/filtros'
import { gerarAlertas, REGRAS_PADRAO } from '../lib/alertas'
import { somarDias } from '../lib/format'
import { t } from '../i18n'

const MonitorContext = createContext(null)

/** Configurações salvas neste navegador (Configurações > Notificações / Dados / Segurança). */
export const CONFIG_PADRAO = {
  intervalo: 60, // segundos; 0 = desligado
  periodoPadrao: '30d',
  tamanhoPagina: 25,
  inatividadeMin: 30, // encerra a sessão após X minutos parado; 0 = nunca
  regras: REGRAS_PADRAO,
  notificacoes: {
    avisosNaTela: true,
    severidades: ['critical', 'warning'],
    navegador: false,
    janelaDias: 7,
  },
}

export const CHAVES_LOCAIS = ['nexus_config', 'nexus_alertas_lidos', 'nexus_email_lembrado', 'nexus_preferencias']

function lerJson(storage, chave) {
  try {
    return JSON.parse(storage.getItem(chave))
  } catch {
    return null
  }
}

/** Junta o que foi salvo com os padrões (mantém campos novos quando a versão muda). */
export function normalizarConfig(salvo) {
  const c = salvo || {}
  return {
    ...CONFIG_PADRAO,
    ...c,
    regras: Object.fromEntries(Object.entries(REGRAS_PADRAO).map(([k, v]) => [k, { ...v, ...c.regras?.[k] }])),
    notificacoes: { ...CONFIG_PADRAO.notificacoes, ...c.notificacoes },
  }
}

function notificarNavegador(alerta) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    new Notification(alerta.titulo, { body: alerta.detalhe, tag: alerta.id })
  } catch {
    // alguns navegadores só permitem notificações via service worker
  }
}

export function MonitorProvider({ children }) {
  const toast = useToast()
  const [config, setConfigState] = useState(() => normalizarConfig(lerJson(localStorage, 'nexus_config')))
  const filtrosPadrao = useMemo(() => ({ ...FILTROS_PADRAO, periodo: config.periodoPadrao }), [config.periodoPadrao])
  const [catalogo, setCatalogo] = useState(null)
  const [periodoDados, setPeriodoDados] = useState(null)
  const [filtros, setFiltros] = useState(() => ({ ...filtrosPadrao, ...lerJson(sessionStorage, 'nexus_filtros') }))
  const [medicoes, setMedicoes] = useState(null)
  const [recentes, setRecentes] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [atualizadoEm, setAtualizadoEm] = useState(null)
  const [versao, setVersao] = useState(0)
  const [lidos, setLidos] = useState(() => new Set(lerJson(localStorage, 'nexus_alertas_lidos') || []))
  const janelaDias = config.notificacoes.janelaDias

  // 1) Catálogo (zonas, turnos, status, tarifas) e período disponível
  useEffect(() => {
    Promise.all([api.getCatalogo(), api.getPeriodo()])
      .then(([c, p]) => { setCatalogo(c); setPeriodoDados(p) })
      .catch((e) => { setErro(e.message); setCarregando(false) })
  }, [])

  const params = useMemo(() => (periodoDados ? resolverFiltros(filtros, periodoDados) : null), [filtros, periodoDados])

  // 2) Medições do recorte filtrado (mantém os dados anteriores na tela enquanto recarrega)
  useEffect(() => {
    if (!params) return
    let ativo = true
    setCarregando(true)
    api.getMedicoes(params)
      .then((dados) => { if (ativo) { setMedicoes(dados); setErro(''); setAtualizadoEm(new Date()) } })
      .catch((e) => ativo && setErro(e.message))
      .finally(() => ativo && setCarregando(false))
    return () => { ativo = false }
  }, [params, versao])

  // 3) Medições recentes, sem filtros, para as notificações
  useEffect(() => {
    if (!periodoDados) return
    let ativo = true
    api.getMedicoes({ dataInicio: somarDias(periodoDados.fim, -(janelaDias - 1)), dataFim: periodoDados.fim })
      .then((dados) => ativo && setRecentes(dados))
      .catch(() => {})
    return () => { ativo = false }
  }, [periodoDados, versao, janelaDias])

  const atualizar = useCallback(async () => {
    try {
      const p = await api.getPeriodo()
      setPeriodoDados((atual) => (atual && atual.ultimaMedicao === p.ultimaMedicao ? atual : p))
    } catch (e) {
      setErro(e.message)
    }
    setVersao((v) => v + 1)
  }, [])

  // Atualização automática
  useEffect(() => {
    if (!config.intervalo) return
    const timer = setInterval(atualizar, config.intervalo * 1000)
    return () => clearInterval(timer)
  }, [config.intervalo, atualizar])

  const alertas = useMemo(() => gerarAlertas(medicoes, config.regras, catalogo), [medicoes, config.regras, catalogo])
  const notificacoes = useMemo(() => gerarAlertas(recentes, config.regras, catalogo), [recentes, config.regras, catalogo])
  const naoLidas = useMemo(() => notificacoes.filter((a) => !lidos.has(a.id)), [notificacoes, lidos])

  // Avisos: um resumo ao entrar e um aviso para cada alerta novo que chegar nas atualizações
  const vistos = useRef(null)
  const ultimosRecentes = useRef(null)
  const configRef = useRef(config)
  configRef.current = config
  useEffect(() => {
    if (!recentes || !catalogo) return
    const { avisosNaTela, severidades, navegador } = configRef.current.notificacoes
    const dadosNovos = ultimosRecentes.current !== recentes
    ultimosRecentes.current = recentes
    const ids = new Set(notificacoes.map((a) => a.id))

    if (vistos.current === null) {
      vistos.current = ids
      const criticos = notificacoes.filter((a) => a.severidade === 'critical' && !lidos.has(a.id))
      if (avisosNaTela && severidades.includes('critical') && criticos.length && !sessionStorage.getItem('nexus_aviso_inicial')) {
        sessionStorage.setItem('nexus_aviso_inicial', '1')
        toast({
          severidade: 'critical',
          titulo: criticos.length === 1 ? t('1 alerta crítico não lido') : t('{n} alertas críticos não lidos', { n: criticos.length }),
          texto: t('Nos últimos {n} dias de dados.', { n: configRef.current.notificacoes.janelaDias }),
          link: { to: '/alertas', rotulo: t('Ver alertas') },
        })
      }
      return
    }
    if (dadosNovos) {
      const novos = notificacoes.filter((a) => !vistos.current.has(a.id) && severidades.includes(a.severidade))
      if (avisosNaTela) {
        novos.slice(0, 3).forEach((a) => toast({ severidade: a.severidade, titulo: a.titulo, texto: a.detalhe, link: { to: '/alertas', rotulo: t('Ver alertas') } }))
        if (novos.length > 3) toast({ severidade: 'warning', titulo: t('Mais {n} alertas novos', { n: novos.length - 3 }), link: { to: '/alertas', rotulo: t('Ver todos') } })
      }
      if (navegador) novos.slice(0, 3).forEach(notificarNavegador)
    }
    vistos.current = ids
  }, [notificacoes, recentes, catalogo, lidos, toast])

  const value = useMemo(() => ({
    catalogo,
    periodoDados,
    filtros,
    filtrosPadrao,
    params,
    medicoes,
    carregando,
    erro,
    atualizadoEm,
    alertas,
    notificacoes,
    naoLidas,
    lidos,
    config,
    atualizar,
    alterarFiltros(patch) {
      setFiltros((atual) => {
        const novo = { ...atual, ...patch }
        sessionStorage.setItem('nexus_filtros', JSON.stringify(novo))
        return novo
      })
    },
    limparFiltros() {
      sessionStorage.setItem('nexus_filtros', JSON.stringify(filtrosPadrao))
      setFiltros(filtrosPadrao)
    },
    marcarLidos(ids) {
      setLidos((atual) => {
        const novo = new Set(atual)
        ids.forEach((id) => novo.add(id))
        localStorage.setItem('nexus_alertas_lidos', JSON.stringify([...novo]))
        return novo
      })
    },
    limparLidos() {
      localStorage.removeItem('nexus_alertas_lidos')
      setLidos(new Set())
    },
    salvarConfig(novaConfig) {
      const c = normalizarConfig(novaConfig)
      localStorage.setItem('nexus_config', JSON.stringify(c))
      setConfigState(c)
    },
  }), [catalogo, periodoDados, filtros, filtrosPadrao, params, medicoes, carregando, erro, atualizadoEm, alertas, notificacoes, naoLidas, lidos, config, atualizar])

  return <MonitorContext.Provider value={value}>{children}</MonitorContext.Provider>
}

export const useMonitor = () => useContext(MonitorContext)
