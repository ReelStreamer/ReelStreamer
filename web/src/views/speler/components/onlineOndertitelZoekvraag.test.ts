import { describe, expect, it } from 'vitest'
import type { NzbInfo } from '../../../api/typen'
import { bouwOndertitelZoekvraag, leesRelease } from './onlineOndertitelZoekvraag'

describe('online ondertitelzoekvraag', () => {
  it.each(['S02E03', '2x03'])('haalt seizoen en aflevering uit %s', (episode) => {
    expect(leesRelease(`downloads/Een.Serie.${episode}.1080p.mkv`)).toEqual({
      titel: 'Een Serie',
      seizoen: 2,
      aflevering: 3,
    })
  })

  it('haalt de titel en het jaar uit een filmbestandsnaam', () => {
    expect(leesRelease('[Groep]_Een.Film.2024.2160p.mkv')).toEqual({ titel: 'Een Film', jaar: 2024 })
  })

  it('gebruikt de opgegeven titel en aflevering bij een afwijkende releasenaam', () => {
    const nzb: NzbInfo = {
      id: 'voorbeeld',
      bestanden: [],
      video: 'Een.Serie.S02E03.1080p.mkv',
      wachtwoord: false,
    }

    expect(bouwOndertitelZoekvraag({ titel: 'Officiële titel', aflevering: 4, tmdb: 42 }, nzb)).toMatchObject({
      titel: 'Officiële titel',
      seizoen: 2,
      aflevering: 4,
      tmdb: 42,
      release: nzb.video,
    })
  })

  it('kan ook met alleen een IMDb-id zoeken', () => {
    const zoekvraag = bouwOndertitelZoekvraag({ imdb: 'tt1234567' }, null)
    expect(zoekvraag.imdb).toBe('tt1234567')
    expect(zoekvraag.titel).toBeUndefined()
    expect(zoekvraag.release).toBeUndefined()
  })
})
