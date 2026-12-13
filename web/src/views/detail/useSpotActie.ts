// Afspelen, de NZB downloaden of naar SABnzbd sturen.
import { useNavigate } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { SpotVolledig } from '@/api/typen'
import type { SpotInfo } from './useSpotGegevens'

export function useSpotActie(id: string, f: SpotVolledig, info: SpotInfo) {
  const navigeer = useNavigate()
  const titel = info?.titel ?? f.titel
  return useMutation({
    mutationFn: async (wat: 'afspelen' | 'download' | 'sab') => {
      const nzb = await api.spotNzb(id)
      if (wat === 'download') window.location.href = api.nzbBestandUrl(nzb.id)
      else if (wat === 'afspelen') {
        const params = new URLSearchParams({ titel, spot: id, naam: f.titel })
        if (info?.jaar) params.set('jaar', String(info.jaar))
        if (info?.tmdbId) params.set('tmdb', String(info.tmdbId))
        if (info?.imdbId) params.set('imdb', info.imdbId)
        void navigeer(`/afspelen/${encodeURIComponent(nzb.id)}?${params}`)
      } else return `Verzonden naar SABnzbd: ${(await api.sabnzbdNzbToevoegen(nzb.id)).naam}`
    },
  })
}

export type SpotActie = ReturnType<typeof useSpotActie>
