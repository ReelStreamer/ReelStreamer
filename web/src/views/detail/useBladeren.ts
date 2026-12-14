// Escape sluit de pagina, pijltjes bladeren door de lijst waar je vandaan kwam.
import { useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { buren, spotAdres } from './gedeeld'

export function useBladeren(id: string, geblokkeerd: boolean, sluitModal?: () => void) {
  const navigeer = useNavigate()
  const [vorige, volgende] = buren(id)
  const naar = useCallback((ander: string) => void navigeer(spotAdres(ander), { replace: true }), [navigeer])

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      const doel = e.target instanceof HTMLElement ? e.target : null
      if (geblokkeerd || doel?.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft' && vorige) naar(vorige)
      if (e.key === 'ArrowRight' && volgende) naar(volgende)
      if (e.key === 'Escape' && !sluitModal) history.back()
    }
    window.addEventListener('keydown', toets)
    return () => window.removeEventListener('keydown', toets)
  }, [vorige, volgende, geblokkeerd, sluitModal, naar])

  return { vorige, volgende, naar, sluiten: sluitModal ?? (() => history.back()) }
}

export type Bladeren = ReturnType<typeof useBladeren>
