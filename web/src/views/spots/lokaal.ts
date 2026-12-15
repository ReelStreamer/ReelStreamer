// Lokale bestanden tussen de spots ("Meenemen in het overzicht" van de plugin Lokale media).
import { useQuery } from '@tanstack/react-query'
import type { Categorie } from '@/api/typen'
import { zichtbareCategorie, type SpotWeergaveInstellingen } from '@/views/spots/filterState/weergaveInstellingen'
import type { Spot } from './types'

export type Lokaal = { soort: string; pad: string; grootte: number; gewijzigd: string }
export type Gemengd = { voor: Map<string, Lokaal[]>; einde: Lokaal[]; aantal: number }

const SOORTEN: Record<string, Categorie> = { films: 'beeld', series: 'series', muziek: 'muziek', boeken: 'boeken', spellen: 'spellen', apps: 'applicaties', erotiek: 'erotiek' }
// Filters die alleen over spots iets zeggen: dan blijven lokale bestanden weg.
const ALLEEN_SPOTS = ['subfilters', 'favorieteSpotters', 'bewaard', 'jaar', 'poster', 'minimumCijfer', 'beginletter', 'alleenSeries', 'perSerie', 'veld']
export const alleenSpots = (adres: URLSearchParams) => ALLEEN_SPOTS.some(naam => adres.get(naam))

export const lokaleTitel = (l: Lokaal) => l.pad.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ')
export const lokaalUrl = (l: Lokaal, route: 'bestand' | 'omzetten' | 'poster' = 'bestand') =>
  `/api/plugin/lokalemedia/${route}?soort=${encodeURIComponent(l.soort)}&pad=${encodeURIComponent(l.pad)}`

export function useLokaal() {
  return useQuery({
    queryKey: ['lokaal-overzicht'],
    retry: false,
    queryFn: async () => {
      const antwoord = await fetch('/api/plugin/lokalemedia/overzicht')
      // Plugin niet geïnstalleerd of uit: gewoon geen lokale bestanden.
      const lijst: unknown = antwoord.ok ? await antwoord.json() : []
      return Array.isArray(lijst) ? (lijst as Lokaal[]) : []
    },
  }).data
}

export function filterLokaal(lijst: Lokaal[], adres: URLSearchParams, weergave: SpotWeergaveInstellingen) {
  if (alleenSpots(adres)) return []
  const categorie = adres.get('categorie')
  const woorden = (adres.get('q') ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  return lijst.filter((l) => {
    const soort = SOORTEN[l.soort.toLowerCase()]
    if (categorie ? soort !== categorie : soort !== undefined && !zichtbareCategorie(soort, weergave)) return false
    const titel = lokaleTitel(l).toLowerCase()
    return woorden.every((w) => titel.includes(w))
  })
}

// Zet elk bestand voor de eerste spot waar het qua sortering vóór hoort. Wat achter de laatst geladen spot valt,
// komt pas als alle spots geladen zijn.
export function meng(spots: Spot[], lokaal: Lokaal[], sorteer: string, compleet: boolean): Gemengd {
  const [veld, richting] = sorteer.split('-')
  const teken = richting === 'asc' ? 1 : -1
  const vergelijk: ((l: Lokaal, s: Spot) => number) | null =
    veld === 'datum' ? (l, s) => Date.parse(l.gewijzigd) - Date.parse(s.datum)
    : veld === 'grootte' ? (l, s) => l.grootte - s.grootte
    : veld === 'titel' ? (l, s) => lokaleTitel(l).localeCompare(s.titel.replace(/[._]+/g, ' '), 'nl')
    : null
  const eigen = (a: Lokaal, b: Lokaal) =>
    teken * (veld === 'grootte' ? a.grootte - b.grootte : veld === 'titel' ? lokaleTitel(a).localeCompare(lokaleTitel(b), 'nl') : Date.parse(a.gewijzigd) - Date.parse(b.gewijzigd))
  const uit: Gemengd = { voor: new Map(), einde: [], aantal: lokaal.length }
  for (const l of [...lokaal].sort(eigen)) {
    const spot = vergelijk ? spots.find((s) => teken * vergelijk(l, s) <= 0) : undefined
    if (spot) uit.voor.set(spot.messageId, [...(uit.voor.get(spot.messageId) ?? []), l])
    else if (compleet) uit.einde.push(l)
  }
  return uit
}
