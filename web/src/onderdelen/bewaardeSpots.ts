import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'

const queryKey = ['spots-bewaard'] as const

export function useBewaardeSpots() {
  return useQuery({ queryKey, queryFn: api.spotsBewaard, retry: false })
}

export function useBewaarSpot() {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: ({ messageId, bewaren }: { messageId: string; bewaren: boolean }) =>
      api.spotBewaren(messageId, bewaren),
    onSuccess: async (_resultaat, { messageId, bewaren }) => {
      await cache.cancelQueries({ queryKey })
      cache.setQueryData<string[]>(queryKey, (oud = []) => {
        const overige = oud.filter(id => id !== messageId)
        return bewaren ? [messageId, ...overige] : overige
      })
      return cache.invalidateQueries({ queryKey })
    },
  })
}
