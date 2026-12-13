import { describe, expect, it } from 'vitest'
import { STANDAARD_WEERGAVE, filteringActief, toonSpot } from './weergaveInstellingen'

describe('verborgen genres', () => {
  const weergave = { ...STANDAARD_WEERGAVE, verborgenGenres: ['d12'] }

  it('verbergt films met dat genre, maar geen muziek met dezelfde code', () => {
    expect(toonSpot({ categorie: 0, subCats: ['z0', 'd12'] }, weergave)).toBe(false)
    expect(toonSpot({ categorie: 0, subCats: ['z0', 'd1'] }, weergave)).toBe(true)
    expect(toonSpot({ categorie: 1, subCats: ['d12'] }, weergave)).toBe(true)
    expect(filteringActief(weergave)).toBe(true)
  })
})
