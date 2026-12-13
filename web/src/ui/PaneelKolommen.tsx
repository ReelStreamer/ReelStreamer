// Panelen in twee kolommen; op een smal scherm onder elkaar. Slepen kan, de indeling wordt bewaard.
import type { ReactNode } from 'react'
import Verplaatsbaar from '@/components/Verplaatsbaar'

export default function PaneelKolommen({ opslag, blokken }: { opslag: string; blokken: Record<string, ReactNode> }) {
  const namen = Object.keys(blokken)
  return (
    <Verplaatsbaar opslag={opslag} blokken={blokken} kolommen={[
      { naam: 'links', breedte: { xs: 12, lg: 6 }, standaard: namen.filter((_, i) => i % 2 === 0) },
      { naam: 'rechts', breedte: { xs: 12, lg: 6 }, standaard: namen.filter((_, i) => i % 2 === 1) },
    ]} />
  )
}
