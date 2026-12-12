import { createContext, Fragment, useContext, useEffect, useMemo, useState } from 'react'
import { setIdioma } from '../i18n'

/** Preferências de acessibilidade, salvas neste navegador. */
export const PREFERENCIAS_PADRAO = {
  tema: 'claro', // claro | escuro | sistema
  idioma: 'pt-BR',
  texto: 'padrao', // padrao | grande | maior
  altoContraste: false,
  reduzirMovimento: false,
}

const CHAVE = 'nexus_preferencias'
const PreferencesContext = createContext(null)

function ler() {
  try {
    return { ...PREFERENCIAS_PADRAO, ...JSON.parse(localStorage.getItem(CHAVE)) }
  } catch {
    return PREFERENCIAS_PADRAO
  }
}

const sistemaEscuro = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(ler)
  const [escuroNoSistema, setEscuroNoSistema] = useState(sistemaEscuro)

  // Acompanha a troca de tema do sistema operacional (opção "Automático")
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const ouvir = (e) => setEscuroNoSistema(e.matches)
    mq.addEventListener('change', ouvir)
    return () => mq.removeEventListener('change', ouvir)
  }, [])

  const temaEfetivo = prefs.tema === 'sistema' ? (escuroNoSistema ? 'escuro' : 'claro') : prefs.tema

  // O idioma precisa estar definido antes de os filhos renderizarem
  setIdioma(prefs.idioma)

  useEffect(() => {
    const html = document.documentElement
    html.lang = prefs.idioma
    html.dataset.theme = temaEfetivo === 'escuro' ? 'dark' : 'light'
    html.dataset.text = prefs.texto
    html.dataset.contrast = prefs.altoContraste ? 'high' : 'normal'
    html.dataset.motion = prefs.reduzirMovimento ? 'reduce' : 'normal'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', temaEfetivo === 'escuro' ? '#17131f' : '#2e2150')
  }, [prefs, temaEfetivo])

  const value = useMemo(() => ({
    prefs,
    temaEfetivo,
    alterar(patch) {
      setPrefs((atual) => {
        const novo = { ...atual, ...patch }
        localStorage.setItem(CHAVE, JSON.stringify(novo))
        return novo
      })
    },
  }), [prefs, temaEfetivo])

  // Trocar o idioma remonta a interface para todos os textos serem traduzidos
  return (
    <PreferencesContext.Provider value={value}>
      <Fragment key={prefs.idioma}>{children}</Fragment>
    </PreferencesContext.Provider>
  )
}

export const usePreferences = () => useContext(PreferencesContext)
