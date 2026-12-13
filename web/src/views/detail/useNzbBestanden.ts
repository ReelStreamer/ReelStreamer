// De NZB wordt pas opgehaald als je een tabblad opent dat de bestanden nodig heeft.
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { nzbOpnieuwProberen } from './nzbRetry'

const MET_BESTANDEN = ['bestanden', 'muziek', 'boeken', 'afleveringen']

export function useNzbBestanden(id: string, tab: string, heeftNzb: boolean) {
  return useQuery({
    queryKey: ['spot-nzb', id],
    queryFn: () => api.spotNzb(id),
    enabled: MET_BESTANDEN.includes(tab) && heeftNzb,
    retry: nzbOpnieuwProberen,
    retryDelay: (poging) => Math.min(800 * 2 ** poging, 4000),
  })
}

export type NzbVraag = ReturnType<typeof useNzbBestanden>
