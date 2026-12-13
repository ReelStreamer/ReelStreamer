import { describe, expect, it } from 'vitest'
import { STANDAARD_WEERGAVE } from './filterState/weergaveInstellingen'
import { filterLokaal, meng, type Lokaal } from './lokaal'
import type { Spot } from './types'

const bestand = (soort: string, pad: string, dag: number): Lokaal => ({ soort, pad, grootte: 1, gewijzigd: `2026-12-0${dag}T00:00:00Z` })
const spot = (id: string, dag: number) => ({ messageId: id, titel: id, grootte: 1, datum: `2026-12-0${dag}T00:00:00Z` }) as Spot

describe('lokale bestanden tussen de spots', () => {
  it('staan op datum tussen de spots; het oudste pas als alles geladen is', () => {
    const lokaal = [bestand('Films', 'oud.mkv', 1), bestand('Films', 'midden.mkv', 4)]
    const half = meng([spot('a', 5), spot('b', 3)], lokaal, 'datum-desc', false)
    expect(half.voor.get('b')?.map((l) => l.pad)).toEqual(['midden.mkv'])
    expect(half.einde).toEqual([])
    expect(meng([spot('a', 5), spot('b', 3)], lokaal, 'datum-desc', true).einde.map((l) => l.pad)).toEqual(['oud.mkv'])
  })

  it('volgen categorie en zoekterm, en verdwijnen bij een spotfilter', () => {
    const lokaal = [bestand('Films', 'De.Film.mkv', 1), bestand('Muziek', 'lied.mp3', 1)]
    const paden = (adres: string) => filterLokaal(lokaal, new URLSearchParams(adres), STANDAARD_WEERGAVE).map((l) => l.pad)
    expect(paden('categorie=beeld&q=de+film')).toEqual(['De.Film.mkv'])
    expect(paden('categorie=muziek')).toEqual(['lied.mp3'])
    expect(paden('jaar=2026')).toEqual([])
  })
})
