// Zelf versleepte volgordes: per gebruiker in een cookie.
import { leesKoekje, zetKoekje } from './koekje'

let gebruiker = ''
/** Gezet zodra bekend is wie er is aangemeld; zonder accounts blijft het leeg. */
export function zetVolgordeGebruiker(naam: string | null | undefined) { gebruiker = naam ?? '' }

// Cookienamen mogen niet alles bevatten en blijven zo kort: een vaste hash van gebruiker en plek.
export function eigenNaam(plek: string): string {
  let hash = 2166136261
  for (const teken of `${gebruiker}\n${plek}`) hash = Math.imul(hash ^ teken.codePointAt(0)!, 16777619)
  return `nzbs-v.${(hash >>> 0).toString(36)}`
}

export function leesVolgordeVan(plek: string): string[] {
  try {
    const waarde = JSON.parse(leesKoekje(eigenNaam(plek)) || '[]') as unknown
    return Array.isArray(waarde) ? waarde.filter((v): v is string => typeof v === 'string') : []
  } catch { return [] }
}

export const zetVolgordeVan = (plek: string, ids: string[]) => zetKoekje(eigenNaam(plek), JSON.stringify(ids))

/** Bewaarde volgorde eerst; onbekende onderdelen houden hun eigen plek erachter. */
export function opVolgorde<T>(items: T[], sleutel: (item: T) => string, volgorde: string[]): T[] {
  const plek = (item: T) => { const i = volgorde.indexOf(sleutel(item)); return i < 0 ? volgorde.length : i }
  return [...items].sort((a, b) => plek(a) - plek(b))
}
