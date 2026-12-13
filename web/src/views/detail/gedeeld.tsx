// Kleine hulpstukken van de detailpagina.
import type { SpotVolledig } from '@/api/typen'

export const datum = (iso: string) => new Date(iso).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' })

export const Icoon = ({ naam }: { naam: string }) => (
  <svg className="sa-icon knop-icoon" aria-hidden="true">
    <use href={`/icons/sprite.svg#${naam}`}></use>
  </svg>
)

export function soort(f: SpotVolledig) {
  if (f.categorie === 1) return 'Muziek'
  if (f.categorie === 2) return 'Spellen'
  if (f.categorie === 3) return 'Apps'
  if (f.subCats.includes('z1')) return 'Series'
  if (f.subCats.includes('z2')) return 'Boeken'
  if (f.subCats.includes('z3')) return 'Erotiek'
  return 'Films'
}

// Volgorde van de lijst waar je vandaan kwam, voor Vorige en Volgende.
export function buren(id: string): [string | undefined, string | undefined] {
  try {
    const lijst = JSON.parse(sessionStorage.getItem('spotlijst') ?? '[]') as string[]
    const i = lijst.indexOf(id)
    return i < 0 ? [undefined, undefined] : [lijst[i - 1], lijst[i + 1]]
  } catch {
    return [undefined, undefined]
  }
}

export type Blokkade = { spotterId: string; poster: string; soort: 'spot' | 'reactie' }

export const spotAdres = (id: string) => `/detail/${encodeURIComponent(id)}`
