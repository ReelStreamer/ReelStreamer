// Alles wat de detailpagina over een spot ophaalt, buiten de inhoud van de tabbladen.
import { useQuery } from '@tanstack/react-query'
import { api, ApiFout, haal } from '@/api/client'
import { metadataBeschikbaar, metadataNietBeschikbaar } from '@/api/metadataSessie'
import type { TitelCijferGegevens } from '@/onderdelen/TitelCijfers'

export function useSpotGegevens(id: string) {
  const metadata = useQuery({
    queryKey: ['spot-info-detail', id],
    queryFn: async () => {
      try {
        return await api.spotsInfo([id])
      } catch (error) {
        if (error instanceof ApiFout && error.status === 503) metadataNietBeschikbaar()
        throw error
      }
    },
    enabled: metadataBeschikbaar(),
    retry: false,
  })
  const info = metadata.data?.find((r) => r.messageId === id)?.info ?? null
  const reacties = useQuery({ queryKey: ['spot-reacties', id], queryFn: () => api.spotReacties(id), retry: false })
  const cijfersTitel = useQuery({ queryKey: ['spot-titel', id], queryFn: () => haal<TitelCijferGegevens>(`/api/spots/${encodeURIComponent(id)}/titel`), retry: false })
  const versies = useQuery({ queryKey: ['spot-versies', id], queryFn: () => api.spotVersies(id), retry: false })
  return { info, reacties, cijfersTitel, versies }
}

export type SpotGegevens = ReturnType<typeof useSpotGegevens>
export type SpotInfo = SpotGegevens['info']
