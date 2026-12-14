import { describe, expect, it } from 'vitest'
import { resterend } from './dagen'

const sleutel = (verloopt: string | null) => ({ id: '1', naam: 'x', aangemaakt: '2026-01-01T00:00:00Z', verloopt })

describe('Resterende dagen van een API-sleutel', () => {
  const nu = Date.parse('2026-01-01T00:00:00Z')
  it('telt een begonnen dag mee', () => expect(resterend(sleutel('2026-01-02T01:00:00Z'), nu)).toBe('2'))
  it('meldt verlopen en onbeperkt', () => {
    expect(resterend(sleutel('2025-12-31T00:00:00Z'), nu)).toBe('Verlopen')
    expect(resterend(sleutel(null), nu)).toBe('Onbeperkt')
  })
})
