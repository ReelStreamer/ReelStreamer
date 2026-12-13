import { afterEach, describe, expect, it, vi } from 'vitest'
import { onthoudVolume } from './volume'

describe('onthoudVolume', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('geeft een nieuwe speler het laatst gekozen volume', () => {
    const opslag = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => opslag.get(k) ?? null, setItem: (k: string, v: string) => void opslag.set(k, v) })
    const eerste = document.createElement('video')
    onthoudVolume(eerste)
    eerste.volume = 0.3
    eerste.onvolumechange?.(new Event('volumechange'))

    const tweede = document.createElement('audio')
    onthoudVolume(tweede)

    expect(tweede.volume).toBe(0.3)
  })
})
