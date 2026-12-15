import { useQuery } from '@tanstack/react-query'
import { haal } from '@/api/client'
import type { TorrentMetadata, TorrentTreffer } from './gegevens'

export function useTorrentMetadata(treffer: TorrentTreffer, kandidaat?: TorrentMetadata, volledig = false) {
  const soort = treffer.soort ?? (volledig ? kandidaat?.soort : undefined)
  const tmdb = treffer.tmdbId ?? (volledig ? kandidaat?.tmdbId : undefined)
  const parameters = new URLSearchParams()
  if (treffer.imdbId) parameters.set('imdb', treffer.imdbId)
  else if (tmdb && soort) {
    parameters.set('tmdb', String(tmdb))
    parameters.set('soort', soort)
  }
  const query = useQuery({
    queryKey: ['torznab-titelmetadata', parameters.toString()],
    queryFn: ({ signal }) => haal<TorrentMetadata | undefined>(`/api/plugin/torznabsearch/metadata?${parameters}`, { signal }).then(info => info ?? null),
    enabled: parameters.size > 0,
    staleTime: 15 * 60_000,
    retry: false,
  })
  return query.data ?? kandidaat
}
