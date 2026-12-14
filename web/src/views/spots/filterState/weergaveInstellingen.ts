import type { Categorie } from '../../../api/typen'
import { koekjesOpslag } from '../../../helpers/koekje'

export const WEERGAVE_SLEUTEL = 'reelstreamer.weergave'
export const WEERGAVE_EVENT = 'reelstreamer:weergave'

export type Hoofdcategorie = 'beeld' | 'geluid' | 'spellen' | 'applicaties'
export const DETAIL_VELDEN = {
  spotter: 'Spotter',
  grootte: 'Grootte',
  datum: 'Datum',
  reacties: 'Reacties',
  tmdb: 'TMDB',
  imdb: 'IMDb',
  verschijningsdatum: 'Verschijnt',
} as const

export const DETAIL_KNOPPEN = {
  blokkeer: 'Blokkeer spotter',
  afspelen: 'Afspelen',
  nzb: 'NZB',
  naarMedia: 'Naar mijn media',
  ddl: 'DDL',
  trailer: 'Trailer',
} as const

type DetailWeergave = {
  opening: 'pagina' | 'modal'
  achtergrondDoorzichtigheid: number
  velden: Record<keyof typeof DETAIL_VELDEN, boolean>
  knoppen: Record<keyof typeof DETAIL_KNOPPEN, boolean>
}

export type SpotWeergaveInstellingen = {
  versie: 1
  hoofdcategorieen: Record<Hoofdcategorie, boolean>
  subcategorieen: Record<Extract<Categorie, 'beeld' | 'series' | 'boeken' | 'erotiek'>, boolean>
  indeling: 'lijst' | 'kaarten'
  perPagina: 25 | 50 | 100 | 200
  gegroepeerd: boolean
  autoLaden: boolean
  detail: DetailWeergave
  toonBeschikbaarheid?: boolean
  toonPaneelMinimaliseren?: boolean
  toonPaneelVolledigScherm?: boolean
  kaartvelden: { imdb: boolean; rottenTomatoes: boolean; reacties: boolean; grootte: boolean; afzender: boolean; datum: boolean; ster: boolean; nzb: boolean; ddl: boolean; speel: boolean; sab: boolean }
  verborgenKnoppen?: string[] // pluginknoppen (plugin/actie) die niet op de kaart staan
  verborgenGenres?: string[] // genrecodes van films, series en erotiek die niet getoond worden
  verborgenBalk?: string[] // knoppen die niet in de filterbalk staan, als "categorie:naam"
  lijstkolommen?: string[] // extra kolommen in de lijstweergave
  kolomvolgorde?: string[]
}

export const STANDAARD_WEERGAVE: SpotWeergaveInstellingen = {
  versie: 1,
  hoofdcategorieen: { beeld: true, geluid: true, spellen: true, applicaties: true },
  subcategorieen: { beeld: true, series: true, boeken: true, erotiek: true },
  indeling: 'kaarten',
  perPagina: 50,
  gegroepeerd: true,
  autoLaden: true,
  detail: {
    opening: 'pagina',
    achtergrondDoorzichtigheid: 60,
    knoppen: { blokkeer: true, afspelen: true, nzb: true, naarMedia: true, ddl: true, trailer: true },
    velden: { spotter: true, grootte: true, datum: true, reacties: true, tmdb: true, imdb: true, verschijningsdatum: true },
  },
  toonBeschikbaarheid: false,
  toonPaneelMinimaliseren: true,
  toonPaneelVolledigScherm: false,
  kaartvelden: { imdb: true, rottenTomatoes: true, reacties: true, grootte: true, afzender: true, datum: true, ster: true, nzb: true, ddl: true, speel: true, sab: true },
}

export function leesWeergave(): SpotWeergaveInstellingen {
  try {
    const ruweWaarde = koekjesOpslag.getItem(WEERGAVE_SLEUTEL)
    if (ruweWaarde) {
      const waarde = JSON.parse(ruweWaarde) as Partial<SpotWeergaveInstellingen>
      if (waarde.versie !== 1) return STANDAARD_WEERGAVE
      return {
        versie: 1,
        hoofdcategorieen: { ...STANDAARD_WEERGAVE.hoofdcategorieen, ...waarde.hoofdcategorieen },
        subcategorieen: { ...STANDAARD_WEERGAVE.subcategorieen, ...waarde.subcategorieen },
        indeling: waarde.indeling === 'lijst' ? 'lijst' : 'kaarten',
        perPagina: [25, 50, 100, 200].includes(waarde.perPagina ?? 0) ? waarde.perPagina as SpotWeergaveInstellingen['perPagina'] : 50,
        gegroepeerd: typeof waarde.gegroepeerd === 'boolean' ? waarde.gegroepeerd : true,
        autoLaden: typeof waarde.autoLaden === 'boolean' ? waarde.autoLaden : true,
        detail: {
          opening: waarde.detail?.opening === 'modal' ? 'modal' : 'pagina',
          achtergrondDoorzichtigheid: typeof waarde.detail?.achtergrondDoorzichtigheid === 'number'
            ? Math.max(0, Math.min(100, waarde.detail.achtergrondDoorzichtigheid))
            : STANDAARD_WEERGAVE.detail.achtergrondDoorzichtigheid,
          velden: { ...STANDAARD_WEERGAVE.detail.velden, ...waarde.detail?.velden },
          knoppen: { ...STANDAARD_WEERGAVE.detail.knoppen, ...waarde.detail?.knoppen },
        },
        toonBeschikbaarheid: waarde.toonBeschikbaarheid === true,
        toonPaneelMinimaliseren: waarde.toonPaneelMinimaliseren !== false,
        toonPaneelVolledigScherm: waarde.toonPaneelVolledigScherm === true,
        kaartvelden: { ...STANDAARD_WEERGAVE.kaartvelden, ...waarde.kaartvelden },
        verborgenKnoppen: Array.isArray(waarde.verborgenKnoppen) ? waarde.verborgenKnoppen : [],
        verborgenGenres: Array.isArray(waarde.verborgenGenres) ? waarde.verborgenGenres : [],
        verborgenBalk: Array.isArray(waarde.verborgenBalk) ? waarde.verborgenBalk : [],
        lijstkolommen: Array.isArray(waarde.lijstkolommen) ? waarde.lijstkolommen : [],
        kolomvolgorde: Array.isArray(waarde.kolomvolgorde) ? waarde.kolomvolgorde : [],
      }
    }
    return { ...STANDAARD_WEERGAVE, gegroepeerd: koekjesOpslag.getItem('reelstreamer.spots.gegroepeerd') !== 'false' }
  } catch {
    return STANDAARD_WEERGAVE
  }
}

export function schrijfWeergave(waarde: SpotWeergaveInstellingen) {
  koekjesOpslag.setItem(WEERGAVE_SLEUTEL, JSON.stringify(waarde))
  window.dispatchEvent(new CustomEvent(WEERGAVE_EVENT, { detail: waarde }))
}

export const CATEGORIE_HOOFD: Record<Categorie, Hoofdcategorie> = {
  beeld: 'beeld', series: 'beeld', boeken: 'beeld', erotiek: 'beeld',
  muziek: 'geluid', spellen: 'spellen', applicaties: 'applicaties',
}

export const CATEGORIE_SUBCODE: Partial<Record<Categorie, string>> = { beeld: 'z0', series: 'z1', boeken: 'z2', erotiek: 'z3' }
const API_HOOFDCATEGORIE: Record<number, Hoofdcategorie> = { 0: 'beeld', 1: 'geluid', 2: 'spellen', 3: 'applicaties' }

export function zichtbareCategorie(categorie: Categorie, waarde: SpotWeergaveInstellingen) {
  return waarde.hoofdcategorieen[CATEGORIE_HOOFD[categorie]] && (CATEGORIE_SUBCODE[categorie] === undefined || waarde.subcategorieen[categorie as keyof SpotWeergaveInstellingen['subcategorieen']])
}

export function toonSpot(spot: { categorie: number; subCats: string[] }, waarde: SpotWeergaveInstellingen) {
  const hoofd = API_HOOFDCATEGORIE[spot.categorie]
  if (!hoofd || !waarde.hoofdcategorieen[hoofd]) return false
  // Genrecodes betekenen bij muziek iets anders: alleen categorie 0 (beeld).
  if (spot.categorie === 0 && waarde.verborgenGenres?.some((code) => spot.subCats.includes(code))) return false
  const sub = Object.entries(CATEGORIE_SUBCODE).filter(([, code]) => spot.subCats.includes(code!))
  return sub.every(([categorie]) => waarde.subcategorieen[categorie as keyof SpotWeergaveInstellingen['subcategorieen']])
}

export function filteringActief(waarde: SpotWeergaveInstellingen) {
  return Object.values(waarde.hoofdcategorieen).some(aan => !aan) || Object.values(waarde.subcategorieen).some(aan => !aan) || Boolean(waarde.verborgenGenres?.length)
}
