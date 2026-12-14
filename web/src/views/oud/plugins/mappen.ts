// De mappen van Lokale media als rijen. Opgeslagen als vaste velden per soort, eigen soorten als "Naam=/map; Naam=/map"
// en in "streamen" de namen die gestreamd mogen worden.
export const SOORTEN = [
  ['films', 'Films'], ['series', 'Series'], ['muziek', 'Muziek'], ['boeken', 'Boeken'],
  ['apps', 'Apps'], ['spellen', 'Spellen'], ['erotiek', 'Erotiek'],
] as const

export type Rij = { soort: string; naam: string; map: string; streamen: boolean }

const label = (soort: string) => SOORTEN.find(([sleutel]) => sleutel === soort)?.[1]
export const rijNaam = (r: Rij) => label(r.soort) ?? r.naam.trim()

export function leesRijen(waarden: Record<string, unknown>): Rij[] {
  const tekst = (sleutel: string) => String(waarden[sleutel] ?? '').trim()
  const lijst = tekst('streamen').split(';').map(n => n.trim().toLowerCase()).filter(Boolean)
  // Nooit opgeslagen: de oude schakelaar "overzicht" gold voor alle mappen.
  const mag = (naam: string) => lijst.length ? lijst.includes(naam.toLowerCase()) : String(waarden.overzicht) === 'true'
  const vast = SOORTEN.filter(([sleutel]) => tekst(sleutel)).map(([sleutel, naam]) => ({ soort: sleutel as string, naam: '', map: tekst(sleutel), streamen: mag(naam) }))
  const eigen = tekst('regels').split(/[;\n]/).map(r => r.split('=')).filter(d => d.length > 1 && d[0].trim()).map(([naam, ...map]) => (
    { soort: 'eigen', naam: naam.trim(), map: map.join('=').trim(), streamen: mag(naam.trim()) }))
  return [...vast, ...eigen]
}

export function schrijfRijen(rijen: Rij[]): Record<string, string> {
  return {
    ...Object.fromEntries(SOORTEN.map(([sleutel]) => [sleutel, rijen.find(r => r.soort === sleutel)?.map.trim() ?? ''])),
    regels: rijen.filter(r => r.soort === 'eigen').map(r => `${r.naam.trim()}=${r.map.trim()}`).join(';'),
    streamen: rijen.filter(r => r.streamen).map(rijNaam).join(';') || '-',
  }
}

// Een eigen naam mag niet gelijk zijn aan een vaste soort of aan een andere eigen naam.
export function dubbeleNaam(rijen: Rij[]) {
  const namen = rijen.filter(r => r.soort === 'eigen').map(r => r.naam.trim().toLowerCase())
  return namen.find((n, i) => namen.indexOf(n) !== i || SOORTEN.some(([sleutel]) => sleutel === n))
}
