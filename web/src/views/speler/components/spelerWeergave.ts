import { koekjesOpslag } from '../../../helpers/koekje'
export type SpelerWeergave = 'pagina' | 'popup' | 'venster' | 'tabblad'
export const sleutelSpelerWeergave = 'reelstreamer.speler.weergave'
const SLEUTEL_LAADDOORZICHT = 'reelstreamer.speler.laaddoorschijn'
export const STANDAARD_LAADTRANSPARANTIE = 45

export function leesSpelerWeergave(): SpelerWeergave {
  const waarde = koekjesOpslag.getItem(sleutelSpelerWeergave)
  return waarde === 'popup' || waarde === 'venster' || waarde === 'tabblad' ? waarde : 'pagina'
}

export function bewaarSpelerWeergave(waarde: SpelerWeergave) {
  koekjesOpslag.setItem(sleutelSpelerWeergave, waarde)
}

const SLEUTEL_BUFFER = 'reelstreamer.speler.buffer'
export const BUFFER_MINIMUM = 60
export const BUFFER_MAXIMUM = 600

/** Seconden die vóór het afspelen geladen moeten zijn; 0 = uit. */
export function leesBufferSeconden(): number {
  try {
    const waarde = Number(koekjesOpslag.getItem(SLEUTEL_BUFFER) ?? 0)
    return Number.isInteger(waarde) && waarde >= BUFFER_MINIMUM && waarde <= BUFFER_MAXIMUM ? waarde : 0
  } catch { return 0 }
}

export function bewaarBufferSeconden(waarde: number) {
  const veilig = waarde > 0 ? Math.min(BUFFER_MAXIMUM, Math.max(BUFFER_MINIMUM, Math.round(waarde))) : 0
  try { koekjesOpslag.setItem(SLEUTEL_BUFFER, String(veilig)) } catch { /* opslag kan door browserinstellingen zijn geblokkeerd */ }
}

const SLEUTEL_SLIM = 'reelstreamer.speler.buffer.slim'

/** Slim: eerder beginnen als het laden sneller gaat dan het afspelen. */
export function leesBufferSlim(): boolean {
  try { return koekjesOpslag.getItem(SLEUTEL_SLIM) === 'ja' } catch { return false }
}

export function bewaarBufferSlim(slim: boolean) {
  try { koekjesOpslag.setItem(SLEUTEL_SLIM, slim ? 'ja' : 'nee') } catch { /* opslag kan door browserinstellingen zijn geblokkeerd */ }
}

export function leesLaadschermTransparantie(): number {
  let rauw: string | null
  try { rauw = koekjesOpslag.getItem(SLEUTEL_LAADDOORZICHT) } catch { return STANDAARD_LAADTRANSPARANTIE }
  if (rauw === null) return STANDAARD_LAADTRANSPARANTIE
  const waarde = Number(rauw)
  return Number.isInteger(waarde) && waarde >= 0 && waarde <= 85 ? waarde : STANDAARD_LAADTRANSPARANTIE
}

export function bewaarLaadschermTransparantie(waarde: number) {
  const veilig = Number.isInteger(waarde) ? Math.min(85, Math.max(0, waarde)) : STANDAARD_LAADTRANSPARANTIE
  try { koekjesOpslag.setItem(SLEUTEL_LAADDOORZICHT, String(veilig)) } catch { /* opslag kan door browserinstellingen zijn geblokkeerd */ }
}
