// Escape sluit de pagina, pijltjes bladeren door de lijst waar je vandaan kwam.
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { buren, spotAdres } from './gedeeld'

export function useBladeren(id: string, geblokkeerd: boolean) {
  const navigeer = useNavigate()
  const [vorige, volgende] = buren(id)
  const naar = (ander: string) => void navigeer(spotAdres(ander), { replace: true })

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      const doel = e.target instanceof HTMLElement ? e.target : null
      if (geblokkeerd || doel?.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft' && vorige) naar(vorige)
      if (e.key === 'ArrowRight' && volgende) naar(volgende)
      if (e.key === 'Escape') history.back()
    }
    window.addEventListener('keydown', toets)
    return () => window.removeEventListener('keydown', toets)
  }, [vorige, volgende, geblokkeerd])

  return { vorige, volgende, naar }
}

export type Bladeren = ReturnType<typeof useBladeren>
