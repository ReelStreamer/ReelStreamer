import { describe, expect, it } from 'vitest'
import { profielAdres } from './profielAdres'

describe('Zoekprofiel toepassen', () => {
  it('geeft subcategorieën en sorteerrichting mee zoals de spotlijst ze leest', () => {
    const adres = new URLSearchParams(profielAdres({ id: '1', naam: 'x', categorie: 2, sub: 'a0, c1', sorteer: 'titel', oplopend: true }).slice(2))
    expect(Object.fromEntries(adres)).toEqual({ categorie: 'spellen', subfilters: 'a0,c1', sorteer: 'titel-asc' })
  })
})
