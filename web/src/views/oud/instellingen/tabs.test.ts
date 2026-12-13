import { describe, expect, it } from 'vitest'
import { magServerInstellingenTonen, PERSOONLIJKE_INSTELLINGEN_TABS, SERVER_INSTELLINGEN_TABS } from './tabs'

describe('instellingengroepen', () => {
  it('toont serverinstellingen alleen aan een beheerder of in accountloze modus', () => {
    expect(magServerInstellingenTonen({ accountsAan: true, rol: 'beheerder' })).toBe(true)
    expect(magServerInstellingenTonen({ accountsAan: false, rol: null })).toBe(true)
    expect(magServerInstellingenTonen({ accountsAan: true, rol: 'gebruiker' })).toBe(false)
    expect(magServerInstellingenTonen(undefined)).toBe(false)
  })

  it('houdt de persoonlijke tabs buiten de servergroep', () => {
    const serverIds = SERVER_INSTELLINGEN_TABS.map(([id]) => id)
    const persoonlijkIds = PERSOONLIJKE_INSTELLINGEN_TABS.map(([id]) => id)
    const persoonlijkeSet = new Set<string>(persoonlijkIds)
    expect(serverIds).toContain('verbindingen')
    expect(serverIds).toContain('achtergrond')
    expect(serverIds).toContain('geblokkeerd')
    expect(serverIds).toContain('wachtwoorden')
    expect(serverIds).toContain('posters')
    expect(serverIds).toContain('controle')
    expect(persoonlijkIds).toContain('speler')
    expect(persoonlijkIds).toContain('weergave')
    expect(persoonlijkIds).toContain('filters')
    expect(persoonlijkIds).toContain('release')
    expect(serverIds.filter(id => persoonlijkeSet.has(id))).toEqual([])
  })
})
