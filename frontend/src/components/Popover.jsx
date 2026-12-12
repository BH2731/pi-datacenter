import { useEffect, useRef, useState } from 'react'

/** Controla abrir/fechar um menu suspenso: fecha ao clicar fora ou apertar Esc. */
export function usePopover() {
  const [aberto, setAberto] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!aberto) return
    const clique = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false) }
    const tecla = (e) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', clique)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', clique)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])
  return { aberto, setAberto, ref }
}
