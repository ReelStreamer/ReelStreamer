import { expect, it, vi } from 'vitest'
import { herlaadWebclientEenmaal } from './webclientHerstel'

it('herlaadt na een ontbrekend JavaScript-bestand één keer per bundel', () => {
  const opslag = new Map<string, string>()
  const reload = vi.fn()
  const browser = {
    sessionStorage: {
      getItem: (sleutel: string) => opslag.get(sleutel) ?? null,
      setItem: (sleutel: string, waarde: string) => { opslag.set(sleutel, waarde) },
    },
    location: { reload },
  }

  herlaadWebclientEenmaal('/assets/index-oud.js', browser)
  herlaadWebclientEenmaal('/assets/index-oud.js', browser)
  expect(reload).toHaveBeenCalledTimes(1)

  herlaadWebclientEenmaal('/assets/index-nieuw.js', browser)
  expect(reload).toHaveBeenCalledTimes(2)
})
