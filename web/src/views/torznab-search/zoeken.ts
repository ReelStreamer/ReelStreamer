import { useQuery } from '@tanstack/react-query'
import { haal } from '@/api/client'
import type { TorrentTreffer } from './gegevens'

export type TorznabZoekantwoord = { resultaten: TorrentTreffer[]; fouten: string[] }

export function useTorznabZoeken(tekst: string, actief = true) {
  return useQuery({
    queryKey: ['torznab-zoeken', tekst],
    queryFn: ({ signal }) => haal<TorznabZoekantwoord>(`/api/plugin/torznabsearch/zoeken?${new URLSearchParams({ tekst })}`, { signal }),
    enabled: actief && tekst.length >= 2 && tekst.length <= 200,
    staleTime: 60_000,
    retry: false,
  })
}

export function torrentDetailAdres(tekst: string, resultaten: TorrentTreffer[], index: number) {
  const treffer = resultaten[index]
  const adres = new URLSearchParams({ tekst, torrent: treffer.titel, bron: treffer.bron })
  const versie = resultaten.slice(0, index).filter(ander => ander.titel === treffer.titel && ander.bron === treffer.bron).length
  if (versie) adres.set('versie', String(versie))
  return `/torznab-search?${adres}`
}
