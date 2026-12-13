import { haal } from './client'

export type ProxyOverzicht = { eigen: string[]; vast: string[]; herkend: string[]; jouwAdres: string | null }

const pad = '/api/instellingen/proxies'

export const proxiesApi = {
  lees: () => haal<ProxyOverzicht>(pad),
  opslaan: (adressen: string[]) => haal<void>(pad, { method: 'PUT', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ adressen }) }),
}
