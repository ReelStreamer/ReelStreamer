export const SERVER_INSTELLINGEN_TABS = [
  ['verbindingen', 'Verbindingen'], ['achtergrond', 'Achtergrond'], ['geblokkeerd', 'Geblokkeerd'], ['wachtwoorden', 'Wachtwoorden'],
  ['posters', 'Posters (TMDB)'], ['controle', 'Usenet-controle'], ['release', 'Releasekeuze'], ['bibliotheek', 'Bibliotheek'],
  ['downloadmap', 'Downloadmap'], ['mediamappen', 'Mediamappen'], ['updates', 'Updates'], ['sabnzbd', 'SABnzbd'], ['meenemen', 'Meenemen'],
  ['wensmeldingen', 'Wensmeldingen'], ['meilisearch', 'Meilisearch'], ['onderhoud', 'Onderhoud'],
] as const

export const PERSOONLIJKE_INSTELLINGEN_TABS = [
  ['speler', 'Speler'], ['weergave', 'Weergave'], ['filters', 'Zoekprofielen'],
] as const

export const INSTELLINGEN_TABS = [...SERVER_INSTELLINGEN_TABS, ...PERSOONLIJKE_INSTELLINGEN_TABS] as const
export type InstellingenTab = typeof INSTELLINGEN_TABS[number][0]

export const PERSOONLIJKE_TAB_START: InstellingenTab = 'speler'
export const isPersoonlijkeTab = (tab: InstellingenTab) => PERSOONLIJKE_INSTELLINGEN_TABS.some(([id]) => id === tab)
export const magServerInstellingenTonen = (aanmelding?: { accountsAan: boolean; rol: string | null }) =>
  aanmelding?.accountsAan === false || aanmelding?.rol === 'beheerder'
