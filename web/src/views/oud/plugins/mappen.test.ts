import { describe, expect, it } from 'vitest'
import { dubbeleNaam, leesRijen, schrijfRijen } from './mappen'

describe('Mappen van Lokale media', () => {
  it('neemt de oude schakelaar over zolang er niets gekozen is', () => {
    expect(leesRijen({ films: '/m/films', overzicht: true })).toEqual([{ soort: 'films', naam: '', map: '/m/films', streamen: true }])
    expect(leesRijen({ films: '/m/films', overzicht: false })[0].streamen).toBe(false)
  })
  it('bewaart soorten, eigen namen en wat gestreamd mag worden', () => {
    const rijen = [{ soort: 'series', naam: '', map: '/m/s', streamen: false }, { soort: 'eigen', naam: 'Audio DTS', map: '/m/dts', streamen: true }]
    const uit = schrijfRijen(rijen)
    expect(uit).toMatchObject({ films: '', series: '/m/s', regels: 'Audio DTS=/m/dts', streamen: 'Audio DTS' })
    expect(leesRijen(uit)).toEqual(rijen)
    expect(schrijfRijen([rijen[0]]).streamen).toBe('-')
  })
  it('weigert een eigen naam die een vaste soort is', () => {
    expect(dubbeleNaam([{ soort: 'eigen', naam: 'Films', map: '/x', streamen: true }])).toBe('films')
  })
})
