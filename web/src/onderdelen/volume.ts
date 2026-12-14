// Volume en dempen onthouden voor video en muziek, per browser.
import { koekjesOpslag } from '../helpers/koekje'
const SLEUTEL = 'reelstreamer.volume'

/** Als ref op <video> of <audio>: zet het bewaarde volume en bewaart elke wijziging. */
export function onthoudVolume(speler: HTMLMediaElement | null) {
  if (!speler) return
  try {
    const bewaard = JSON.parse(koekjesOpslag.getItem(SLEUTEL) ?? 'null') as { volume?: number; stil?: boolean } | null
    if (typeof bewaard?.volume === 'number' && bewaard.volume >= 0 && bewaard.volume <= 1) speler.volume = bewaard.volume
    if (typeof bewaard?.stil === 'boolean') speler.muted = bewaard.stil
  } catch { /* Geen of onleesbare opslag: het standaardvolume blijft. */ }
  speler.onvolumechange = () => {
    try { koekjesOpslag.setItem(SLEUTEL, JSON.stringify({ volume: speler.volume, stil: speler.muted })) } catch { /* Opslag geblokkeerd. */ }
  }
}
