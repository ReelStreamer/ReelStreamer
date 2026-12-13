import { describe, expect, it } from 'vitest'
import { afspeelbaarMet } from './afspeelbaar'

describe('afspeelbaarMet', () => {
  it('kijkt eerst naar de extensies', () => {
    expect(afspeelbaarMet(['blad.pdf'], 'Iets 1080p')).toBe('boek')
    expect(afspeelbaarMet(['strip 01.cbr', 'strip 02.cbr'])).toBe('boek')
    expect(afspeelbaarMet(['film.mkv', 'info.pdf'])).toBe('video')
    expect(afspeelbaarMet(['01.flac'])).toBe('muziek')
  })

  it('valt terug op de titel en weet het anders niet', () => {
    expect(afspeelbaarMet(['x.part1.rar'], 'Kookboek (EPUB)')).toBe('boek')
    expect(afspeelbaarMet(['x.rar'], 'Film.2026.1080p.WEB-DL')).toBe('video')
    expect(afspeelbaarMet(['x.rar', 'x-sample.mkv'], 'Tijdschrift PDF')).toBe('boek')
    expect(afspeelbaarMet(['x.rar'], 'Onbekend')).toBeNull()
  })
})
