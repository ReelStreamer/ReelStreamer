export const SERVER_INSTELLINGEN_TABS = [
  ['verbindingen', 'NewsServer'], ['achtergrond', 'Achtergrond'], ['geblokkeerd', 'Geblokkeerd'], ['wachtwoorden', 'Wachtwoorden'],
  ['posters', 'Extra metadata'],
  ['downloadmap', 'Tijdelijke bestanden'], ['updates', 'Updates'], ['sabnzbd', 'SABnzbd'], ['proxy', 'Proxy'], ['meenemen', 'Import / export'],
  ['wensmeldingen', 'Wensmeldingen'], ['meilisearch', 'Quicksearch'], ['onderhoud', 'Onderhoud'], ['streaming', 'Streaming'],
] as const

export const PERSOONLIJKE_INSTELLINGEN_TABS = [
  ['speler', 'Speler'], ['weergave', 'Overzicht'], ['detail', 'Detail'], ['release', 'Releasekeuze'], ['filters', 'Zoekprofielen'], ['pluginvoorkeuren', 'Mijn pluginvoorkeuren'], ['api-sleutels', 'API-sleutels'],
] as const

export const INSTELLINGEN_TABS = [...SERVER_INSTELLINGEN_TABS, ...PERSOONLIJKE_INSTELLINGEN_TABS] as const
export type InstellingenTab = typeof INSTELLINGEN_TABS[number][0]
export type InstellingenTabOptie = readonly [InstellingenTab, string]

export const magServerInstellingenTonen = (aanmelding?: { accountsAan: boolean; rol: string | null }) =>
  aanmelding?.accountsAan === false || aanmelding?.rol === 'beheerder'
