// Welke tabbladen een spot krijgt: muziek, boeken en series hebben de eigen lijst vooraan.
import type { Tab } from './InhoudTabs'

export function inhoudTabs(categorie: number, isBoek: boolean, isSerie: boolean): Tab[] {
  return [
    ...(categorie === 1 ? [{ sleutel: 'muziek', icoon: 'music', naam: 'Muziek' }] : []),
    ...(isBoek ? [{ sleutel: 'boeken', icoon: 'book-open', naam: 'Boeken' }] : []),
    ...(isSerie ? [{ sleutel: 'afleveringen', icoon: 'tv', naam: 'Afleveringen' }] : []),
    { sleutel: 'over', icoon: 'file-text', naam: 'Beschrijving' },
    { sleutel: 'bestanden', icoon: 'folder', naam: 'Bestanden in NZB' },
    { sleutel: 'nfo', icoon: 'file', naam: 'Ruwe NFO' },
  ]
}
