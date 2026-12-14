import { describe, expect, it, vi } from 'vitest'
import { zetKoekje } from '../../../helpers/koekje'
import {
  leesWeergave,
  schrijfWeergave,
  STANDAARD_WEERGAVE,
  WEERGAVE_EVENT,
  WEERGAVE_SLEUTEL,
} from './weergaveInstellingen'

describe('opgeslagen spotweergave', () => {
  it('vult ontbrekende velden van een oudere voorkeur aan', () => {
    zetKoekje(WEERGAVE_SLEUTEL, JSON.stringify({
      versie: 1,
      indeling: 'lijst',
      gegroepeerd: false,
      kaartvelden: { imdb: false },
      detail: { opening: 'modal', velden: { imdb: false } },
    }))

    expect(leesWeergave()).toMatchObject({
      indeling: 'lijst',
      perPagina: 50,
      gegroepeerd: false,
      kaartvelden: { imdb: false, reacties: true },
      detail: { opening: 'modal', achtergrondDoorzichtigheid: 60, velden: { imdb: false, tmdb: true } },
    })
  })

  it.each(['{', '{"versie":2}'])('valt terug op de standaard bij %s', (waarde) => {
    zetKoekje(WEERGAVE_SLEUTEL, waarde)
    expect(leesWeergave()).toEqual(STANDAARD_WEERGAVE)
  })

  it.each([0, 75])('herstelt de standaard bij een ongeldige paginagrootte van %i', (perPagina) => {
    zetKoekje(WEERGAVE_SLEUTEL, JSON.stringify({
      versie: 1,
      perPagina,
    }))

    expect(leesWeergave().perPagina).toBe(50)
  })

  it.each([[-10, 0], [120, 100]])('begrenst de achtergrondwaarde %i tot %i', (waarde, verwacht) => {
    zetKoekje(WEERGAVE_SLEUTEL, JSON.stringify({
      versie: 1,
      perPagina: 75,
      detail: { achtergrondDoorzichtigheid: waarde },
    }))

    expect(leesWeergave().perPagina).toBe(50)
    expect(leesWeergave().detail.achtergrondDoorzichtigheid).toBe(verwacht)
  })

  it('bewaart de voorkeur en meldt de wijziging', () => {
    const luisteraar = vi.fn<(event: Event) => void>()
    const voorkeur = { ...STANDAARD_WEERGAVE, perPagina: 100 as const, verborgenGenres: ['d12'] }
    window.addEventListener(WEERGAVE_EVENT, luisteraar, { once: true })

    try {
      schrijfWeergave(voorkeur)

      expect(leesWeergave()).toMatchObject(voorkeur)
      expect(luisteraar).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ detail: voorkeur }))
    } finally {
      window.removeEventListener(WEERGAVE_EVENT, luisteraar)
    }
  })
})
