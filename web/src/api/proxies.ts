import { haal } from './client'

export type ProxyOverzicht = { eigen: string[]; vast: string[]; herkend: string[]; jouwAdres: string | null; eigenNetwerk: boolean }

const pad = '/api/instellingen/proxies'

export const proxiesApi = {
  lees: () => haal<ProxyOverzicht>(pad),
  opslaan: (wijziging: { adressen: string[]; eigenNetwerk?: boolean }) => haal<void>(pad, { method: 'PUT', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(wijziging) }),
}
