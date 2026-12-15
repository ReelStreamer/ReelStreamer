export type TorrentTreffer = {
  id: string
  titel: string
  bron: string
  downloadUrl: string
  magnetUrl: string | null
  grootte: number | null
  seeders: number | null
  leechers: number | null
  beschrijving: string | null
  datum: string | null
  imdbId?: string | null
  tmdbId?: number | null
  soort?: 'film' | 'serie' | null
}

export type TorrentMetadata = {
  titel: string
  jaar: number | null
  poster: string | null
  tmdbId?: number
  soort?: 'film' | 'serie'
  imdbId?: string | null
  omschrijving?: string | null
  overzicht?: string | null
  waardering?: number | null
  cijfer?: number | null
  genres?: string[]
  duur?: number | null
  trailer?: string | null
}

const normaal = (titel: string) => titel.toLocaleLowerCase('nl-NL').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function bijbehorendeMetadata(titel: string, kandidaten: TorrentMetadata[]) {
  const release = normaal(titel)
  const matches = kandidaten.filter(item => {
    if (!item.jaar || !item.titel) return false
    const begin = `${normaal(item.titel)} ${item.jaar}`
    return release === begin || release.startsWith(`${begin} `)
  })
  return matches.length === 1 ? matches[0] : undefined
}

export function torrentGrootte(bytes: number | null) {
  if (bytes === null || bytes < 0) return 'Onbekend'
  const eenheden = ['B', 'KB', 'MB', 'GB', 'TB']
  let waarde = bytes
  let nr = 0
  while (waarde >= 1024 && nr < eenheden.length - 1) {
    waarde /= 1024
    nr++
  }
  return `${waarde.toLocaleString('nl-NL', { maximumFractionDigits: nr === 0 ? 0 : 1 })} ${eenheden[nr]}`
}
