import type { MenuItemType } from '@/types/layout'

// teller: sleutel in /api/spots/aantallen (nieuw in de laatste 24 uur)
const icoon = (naam: string) => `/icons/sprite.svg#${naam}`
const categorie = (key: string, label: string, naam: string, kleur: string, teller: string, url = `/?categorie=${key}`): MenuItemType =>
  ({ key, label, icon: icoon(naam), kleur, teller, url })

export const menuItems: MenuItemType[] = [
  { key: 'categorieen', label: 'Categorieën', isTitle: true },
  categorie('alles', 'Alles', 'globe', '#3b82f6', 'alles', '/'),
  categorie('beeld', 'Films', 'film', '#f97316', 'beeld'),
  categorie('series', 'Series', 'tv', '#8b5cf6', 'series'),
  categorie('muziek', 'Muziek', 'music', '#ec4899', 'muziek'),
  categorie('spellen', 'Spellen', 'target', '#10b981', 'spellen'),
  categorie('applicaties', 'Apps', 'monitor', '#0ea5e9', 'applicaties'),
  categorie('boeken', 'Boeken', 'book-open', '#f59e0b', 'boeken'),
  categorie('erotiek', 'Erotiek', 'eye-off', '#ef4444', 'erotiek'),
  { key: 'spot-toevoegen', label: 'Spot toevoegen', icon: icoon('plus-circle'), kleur: '#64748b', url: '/spot-toevoegen' },
  { key: 'downloads', label: 'Downloaded', icon: icoon('download'), kleur: '#64748b', url: '/downloads' },
  { key: 'werkruimte', label: 'Werkruimte', isTitle: true },
  { key: 'wensen', label: 'Wensenlijst', icon: '/icons/sprite.svg#heart', url: '/wensen' },
  { key: 'torrent-zoeken', label: 'TorznabSearch', icon: '/icons/sprite.svg#search', url: '/torznab-search' },
  { key: 'meldingen', label: 'Meldingen', icon: '/icons/sprite.svg#bell', url: '/meldingen' },
  { key: 'lokale-media', label: 'Lokale media', icon: '/icons/sprite.svg#folder', url: '/lokale-media' },
  { key: 'status', label: 'Server status', icon: '/icons/sprite.svg#activity', url: '/status' },
  { key: 'documentatie', label: 'Documentatie', icon: icoon('book-open'), url: '/documentatie' },
  { key: 'beheer', label: 'Beheer', isTitle: true },
  { key: 'gebruikers', label: 'Gebruikers', icon: '/icons/sprite.svg#users', url: '/gebruikers' },
  { key: 'instellingen-server', label: 'Serverinstellingen', icon: '/icons/sprite.svg#settings', url: '/instellingen', elkeTab: true },
  { key: 'instellingen-persoonlijk', label: 'Persoonlijke instellingen', icon: '/icons/sprite.svg#user', url: '/persoonlijke-instellingen', elkeTab: true },
  { key: 'instellingen-plugins', label: 'Pluginbeheer', icon: '/icons/sprite.svg#package', url: '/plugins', elkeTab: true },
]
