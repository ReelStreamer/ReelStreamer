// Subfilters per categorie uit de vorige webclient; gebruikt door de huidige spotsweergave.
import type { Categorie } from '@/api/typen'

type SubFilter = { id: string; label: string; code?: string; group?: string }
const codeFilters = (groep: string, codes: [string, string][]): SubFilter[] => codes.map(([code, label]) => ({ id: code, code, group: groep, label: `${groep} · ${label}` }))
const videoFilters = [
  ...codeFilters('Formaat', [['a0', 'DivX'], ['a1', 'WMV'], ['a2', 'MPG'], ['a3', 'DVD5'], ['a4', 'HD other'], ['a6', 'Blu-ray'], ['a7', 'HD-DVD'], ['a8', 'WMVHD'], ['a9', 'x264'], ['a10', 'DVD9'], ['a14', '3D'], ['a15', 'UHD']]),
  ...codeFilters('Bron', [['b0', 'CAM'], ['b3', 'Retail'], ['b4', 'TV'], ['b7', 'R5'], ['b9', 'Telesync'], ['b11', 'WEB-DL'], ['b12', 'WEBRip'], ['b13', 'HDRip']]),
  ...codeFilters('Taal/ondertitels', [['c0', 'Geen ondertitels'], ['c1', 'NL extern'], ['c2', 'NL ingebakken'], ['c3', 'EN extern'], ['c4', 'EN ingebakken'], ['c6', 'NL beschikbaar'], ['c7', 'EN beschikbaar'], ['c10', 'Engels gesproken'], ['c11', 'Nederlands gesproken'], ['c12', 'Duits gesproken'], ['c13', 'Frans gesproken'], ['c14', 'Spaans gesproken'], ['c15', 'Aziatisch gesproken']]),
  ...codeFilters('Genre', [['d0', 'Actie'], ['d1', 'Avontuur'], ['d2', 'Animatie'], ['d3', 'Cabaret'], ['d4', 'Komedie'], ['d5', 'Misdaad'], ['d6', 'Documentaire'], ['d7', 'Drama'], ['d8', 'Familie'], ['d9', 'Fantasie'], ['d10', 'Filmhuis'], ['d11', 'Televisie'], ['d12', 'Horror'], ['d13', 'Muziek'], ['d14', 'Musical'], ['d15', 'Mysterie'], ['d16', 'Romantiek'], ['d17', 'Sciencefiction'], ['d18', 'Sport'], ['d19', 'Korte film'], ['d20', 'Thriller'], ['d21', 'Oorlog'], ['d22', 'Western'], ['d28', 'Aziatisch'], ['d29', 'Anime'], ['d41', 'Historie'], ['d50', 'Detective'], ['d51', 'Dieren'], ['d52', 'Humor'], ['d54', 'Waargebeurd']]),
]
const bookFilters = [
  ...codeFilters('Formaat', [['a5', 'ePub'], ['a11', 'PDF']]), ...codeFilters('Bron', [['b3', 'Retail'], ['b10', 'Scan']]),
  ...codeFilters('Taal', [['c10', 'Engels'], ['c11', 'Nederlands'], ['c12', 'Duits'], ['c13', 'Frans'], ['c14', 'Spaans'], ['c15', 'Aziatisch']]),
  ...codeFilters('Genre', [['d1', 'Avontuur'], ['d5', 'Misdaad'], ['d7', 'Drama'], ['d9', 'Fantasie'], ['d15', 'Mysterie'], ['d16', 'Romantiek'], ['d17', 'Sciencefiction'], ['d20', 'Thriller'], ['d21', 'Oorlog'], ['d30', 'Cover'], ['d31', 'Stripboek'], ['d32', 'Cartoons'], ['d33', 'Jeugd'], ['d34', 'Zakelijk'], ['d35', 'Computer'], ['d36', 'Hobby'], ['d37', 'Koken'], ['d38', 'Handwerken'], ['d39', 'Knutsels'], ['d40', 'Gezondheid'], ['d41', 'Historie'], ['d42', 'Psychologie'], ['d43', 'Krant'], ['d44', 'Tijdschrift'], ['d45', 'Wetenschap'], ['d46', 'Vrouw'], ['d47', 'Religie'], ['d48', 'Roman'], ['d49', 'Biografie'], ['d50', 'Detective'], ['d51', 'Dieren'], ['d52', 'Humor'], ['d53', 'Reizen'], ['d55', 'Non-fictie'], ['d57', 'Poëzie'], ['d58', 'Sprookje'], ['d59', 'Techniek'], ['d60', 'Kunst']]),
]
const musicFilters = [
  ...codeFilters('Type', [['z0', 'Album'], ['z1', 'Liveset'], ['z2', 'Podcast'], ['z3', 'Luisterboek']]),
  ...codeFilters('Formaat', [['a0', 'MP3'], ['a1', 'WMA'], ['a2', 'WAV'], ['a3', 'OGG'], ['a4', 'EAC'], ['a5', 'DTS'], ['a6', 'AAC'], ['a7', 'APE'], ['a8', 'FLAC']]),
  ...codeFilters('Bron', [['b0', 'CD'], ['b1', 'Radio'], ['b3', 'DVD'], ['b5', 'Vinyl'], ['b6', 'Stream']]),
  ...codeFilters('Bitrate', [['c0', 'Variabel'], ['c1', '< 96 kbit'], ['c2', '96 kbit'], ['c3', '128 kbit'], ['c4', '160 kbit'], ['c5', '192 kbit'], ['c6', '256 kbit'], ['c7', '320 kbit'], ['c8', 'Lossless'], ['c9', 'Overig']]),
  ...codeFilters('Genre', [['d0', 'Blues'], ['d1', 'Verzamelalbum'], ['d2', 'Cabaret'], ['d3', 'Dance'], ['d4', 'Diverse'], ['d5', 'Hardcore'], ['d7', 'Jazz'], ['d8', 'Jeugd'], ['d9', 'Klassiek'], ['d11', 'Nederlands'], ['d13', 'Pop'], ['d14', 'R&B'], ['d15', 'Hiphop'], ['d16', 'Reggae'], ['d18', 'Rock'], ['d19', 'Soundtrack'], ['d23', 'Disco'], ['d24', 'Klassiekers'], ['d25', 'Metal'], ['d26', 'Country'], ['d27', 'Dubstep'], ['d28', 'Nederhop'], ['d29', 'Drum & bass'], ['d30', 'Electro'], ['d31', 'Folk'], ['d32', 'Soul'], ['d33', 'Trance'], ['d34', 'Balkan'], ['d35', 'Techno'], ['d36', 'Ambient'], ['d37', 'Latin'], ['d38', 'Live']]),
]
const gameFilters: SubFilter[] = [
  ...codeFilters('Platform', [['a0', 'Windows'], ['a1', 'Mac'], ['a2', 'Linux'], ['a3', 'PlayStation'], ['a4', 'PlayStation 2'], ['a5', 'PSP'], ['a6', 'Xbox'], ['a7', 'Xbox 360'], ['a8', 'Gameboy Advance'], ['a9', 'GameCube'], ['a10', 'Nintendo DS'], ['a11', 'Wii'], ['a12', 'PS3'], ['a13', 'Windows Phone'], ['a14', 'iOS'], ['a15', 'Android'], ['a16', '3DS'], ['a17', 'PS4'], ['a18', 'Xbox One']]),
  ...codeFilters('Uitgave', [['b1', 'Rip'], ['b2', 'Retail'], ['b3', 'DLC'], ['b5', 'Patch'], ['b6', 'Crack']]),
  ...codeFilters('Genre', [['c0', 'Actie'], ['c1', 'Avontuur'], ['c2', 'Strategie'], ['c3', 'Rollenspel'], ['c4', 'Simulatie'], ['c5', 'Race'], ['c6', 'Vliegen'], ['c7', 'Shooter'], ['c8', 'Platform'], ['c9', 'Sport'], ['c10', 'Jeugd'], ['c11', 'Puzzel'], ['c13', 'Bordspel'], ['c14', 'Kaarten'], ['c15', 'Educatie'], ['c16', 'Muziek'], ['c17', 'Familie']]),
  { id: 'game_update', label: 'Update / DLC' },
  { id: 'game_vr', label: 'VR' },
  { id: 'game_nl', label: 'Nederlands' },
]
const appFilters = [
  ...codeFilters('Platform', [['a0', 'Windows'], ['a1', 'Mac'], ['a2', 'Linux'], ['a3', 'OS/2'], ['a4', 'Windows Phone'], ['a5', 'Navigatie'], ['a6', 'iOS'], ['a7', 'Android']]),
  ...codeFilters('Type', [['b0', 'Audio'], ['b1', 'Video'], ['b2', 'Graphics'], ['b6', 'Plugins'], ['b15', 'Download'], ['b23', 'Beveiliging'], ['b24', 'Systeem'], ['b25', 'Overig'], ['b26', 'Educatie'], ['b27', 'Office'], ['b28', 'Internet']]),
]
const eroticFilters = codeFilters('Genre', [['d72', 'Bi'], ['d73', 'Lesbisch'], ['d74', 'Homo'], ['d75', 'Hetero'], ['d76', 'Amateur'], ['d77', 'Groep'], ['d78', 'POV'], ['d79', 'Solo'], ['d80', 'Jong (18+)'], ['d81', 'Soft'], ['d82', 'Fetisj'], ['d83', 'Mature'], ['d84', 'BBW'], ['d85', 'SM'], ['d86', 'Hard'], ['d87', 'Dark'], ['d88', 'Hentai'], ['d89', 'Buiten']])
const latestFilters: SubFilter[] = [
  { id: 'laatste_update', label: 'Laatste update' },
  { id: 'vandaag', label: 'Vandaag' },
  { id: '24u', label: 'Laatste 24 uur' },
  { id: '7d', label: 'Laatste 7 dagen' },
  { id: 'reacties', label: 'Met reacties' },
  { id: 'populair', label: 'Populair (5+)' },
  { id: 'groot', label: 'Groter dan 10 GB' },
]
const resolutieFilters: SubFilter[] = [
  { id: '2160p', label: '2160p / 4K' },
  { id: '1080p', label: '1080p' },
  { id: '720p', label: '720p' },
  { id: 'x265', label: 'x265 / HEVC' },
]
const filterLabel = (filter: SubFilter) => filter.group ? filter.label.slice(filter.group.length + 3) : filter.label
const filterGroep = (filter: SubFilter) => {
  if (filter.group === 'Formaat') return 'Formaat'
  if (filter.group === 'Bron') return 'Bron'
  if (filter.group?.startsWith('Taal')) return 'Taal/ondertitels'
  if (filter.group === 'Genre') return 'Genre'
  if (['2160p', '1080p', '720p', 'x265'].includes(filter.id)) return 'Resolutie'
  return 'Overig'
}
const SUBFILTERS: Record<Categorie | 'alles', SubFilter[]> = {
  alles: latestFilters,
  beeld: [...videoFilters, ...resolutieFilters], series: [...videoFilters, ...resolutieFilters, { id: 'seizoen', label: 'Compleet seizoen' }],
  boeken: bookFilters, muziek: musicFilters, spellen: gameFilters, applicaties: appFilters,
  erotiek: [...videoFilters.filter(filter => !filter.code?.startsWith('d')), ...eroticFilters, ...resolutieFilters],
}

export { SUBFILTERS, filterLabel, filterGroep }
export type { SubFilter }
