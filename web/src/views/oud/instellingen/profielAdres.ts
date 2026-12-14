// Van een zoekprofiel naar het adres van de spotlijst, met de namen die de lijst leest.
export type Profiel = { id: string; naam: string; categorie?: number | null; sub?: string | null; poster?: string | null; veld?: string | null; jaar?: string | null; sorteer?: string | null; oplopend?: boolean | null; minimumCijfer?: number | null }

// Volgorde is het categorienummer van de server.
export const PROFIEL_CATEGORIEEN = [
  { slug: 'beeld', naam: 'Films' }, { slug: 'muziek', naam: 'Muziek' }, { slug: 'spellen', naam: 'Spellen' }, { slug: 'applicaties', naam: 'Apps' },
]

export function profielAdres(p: Profiel) {
  const params = new URLSearchParams()
  const waarden = {
    categorie: p.categorie == null ? null : PROFIEL_CATEGORIEEN[p.categorie]?.slug,
    subfilters: (p.sub ?? '').split(/[\s,]+/).filter(Boolean).join(','),
    poster: p.poster, veld: p.veld, jaar: p.jaar, minimumCijfer: p.minimumCijfer,
    sorteer: p.sorteer ? `${p.sorteer}-${p.oplopend ? 'asc' : 'desc'}` : null,
  }
  for (const [naam, waarde] of Object.entries(waarden)) if (waarde !== null && waarde !== undefined && waarde !== '') params.set(naam, String(waarde))
  return `/?${params.toString()}`
}
