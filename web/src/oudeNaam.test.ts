import { describe, expect, it, vi } from 'vitest'
import { neemOudeNaamOver } from './oudeNaam'

// De testomgeving heeft geen eigen localStorage.
function namaakOpslag(): Storage {
  const waarden = new Map<string, string>()
  return {
    get length() { return waarden.size },
    key: (i: number) => [...waarden.keys()][i] ?? null,
    getItem: (sleutel: string) => waarden.get(sleutel) ?? null,
    setItem: (sleutel: string, waarde: string) => void waarden.set(sleutel, waarde),
    removeItem: (sleutel: string) => void waarden.delete(sleutel),
    clear: () => waarden.clear(),
  }
}

describe('neemOudeNaamOver', () => {
  it('verhuist voorkeuren naar de nieuwe naam zonder bestaande te overschrijven', () => {
    vi.stubGlobal('localStorage', namaakOpslag())
    vi.stubGlobal('sessionStorage', namaakOpslag())
    localStorage.setItem('nzbstreamer.volume', '0.4')
    localStorage.setItem('nzbstreamer.trailers.gezien', 'oud')
    localStorage.setItem('reelstreamer.trailers.gezien', 'nieuw')
    document.cookie = 'nzbstreamer_muziek_autoplay=uit; path=/'

    neemOudeNaamOver()

    expect(localStorage.getItem('reelstreamer.volume')).toBe('0.4')
    expect(localStorage.getItem('reelstreamer.trailers.gezien')).toBe('nieuw')
    expect(localStorage.getItem('nzbstreamer.volume')).toBeNull()
    expect(document.cookie).toContain('reelstreamer_muziek_autoplay=uit')
  })
})
