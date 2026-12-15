import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Alert, Button, Form, Spinner } from 'react-bootstrap'
import { api, haal } from '@/api/client'
import { usePluginVoorkeuren } from '@/onderdelen/pluginVoorkeuren'
import { bouwOndertitelZoekvraagVoorRelease, leesRelease } from '../speler/components/onlineOndertitelZoekvraag'
import type { TorrentMetadata, TorrentTreffer } from './gegevens'
import { useTorrentMetadata } from './useTorrentMetadata'

type Spoor = { id: string; taal?: string | null; label: string; url: string }
type Aanbod = { voltooid: boolean; sporen: Spoor[] }
const spelerUrl = '/api/plugin/torrreelstreamer'

export default function TorrentVideo({ bron, hash, index, bestand, treffer, kandidaat }: {
  bron: string
  hash: string
  index: number
  bestand: string
  treffer: TorrentTreffer
  kandidaat?: TorrentMetadata
}) {
  const [status, zetStatus] = useState<'bufferen' | 'gereed' | 'fout'>('bufferen')
  const [keuze, kies] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const pad = `${encodeURIComponent(hash)}/${index}`
  const metadata = useTorrentMetadata(treffer, kandidaat)
  const voorkeur = usePluginVoorkeuren('ondertitels')
  const lokaal = useQuery({
    queryKey: ['torrent-ondertitels', hash, index],
    queryFn: ({ signal }) => haal<Aanbod>(`${spelerUrl}/ondertitels/${pad}`, { signal }),
    retry: false,
    refetchInterval: query => query.state.data?.voltooid === false ? 15_000 : false,
  })
  const onlineBeschikbaar = useQuery({
    queryKey: ['plugin-beschikbaar', 'ondertitels'],
    queryFn: async ({ signal }) => (await fetch('/api/plugin/ondertitels/beschikbaar', { signal })).ok,
    retry: false,
    staleTime: 30_000,
  })
  const online = useMutation({
    mutationFn: async () => {
      const release = leesRelease(treffer.titel)
      const videoInfo = leesRelease(bestand)
      const vraag = bouwOndertitelZoekvraagVoorRelease({
        titel: metadata?.titel || release.titel,
        jaar: metadata?.jaar ?? release.jaar,
        imdb: metadata?.imdbId ?? treffer.imdbId ?? undefined,
        tmdb: metadata?.tmdbId ?? treffer.tmdbId ?? undefined,
        seizoen: videoInfo.seizoen ?? release.seizoen,
        aflevering: videoInfo.aflevering ?? release.aflevering,
      }, bestand)
      const talen = voorkeur.data?.waarden.talen
      if (typeof talen === 'string' && talen.trim()) vraag.talen = talen.trim()
      try {
        vraag.hash = (await haal<{ hash: string }>(`${spelerUrl}/moviehash/${pad}`, { signal: AbortSignal.timeout(2500) })).hash
      } catch { /* Zoeken kan al voordat het videobestand volledig op schijf staat. */ }
      return api.onlineOndertitels(vraag)
    },
    onSuccess: gevonden => {
      if (gevonden[0]) kies(`online:${gevonden[0].id}`)
    },
  })

  const sporen: Spoor[] = [
    ...(lokaal.data?.sporen ?? []),
    ...(online.data ?? []).slice(0, 10).map(resultaat => ({
      id: `online:${resultaat.id}`,
      taal: resultaat.taal,
      label: `${resultaat.taal} · ${resultaat.naam}`,
      url: api.onlineOndertitelUrl(resultaat.id),
    })),
  ]
  useEffect(() => {
    video.current?.querySelectorAll('track').forEach(element => {
      if (element.track) element.track.mode = element.dataset.spoor === keuze ? 'showing' : 'disabled'
    })
  }, [keuze, lokaal.data, online.data])

  return (
    <>
      {status === 'bufferen' && <div role="status" className="mb-3"><Spinner size="sm" className="me-2" />Torrent bufferen…</div>}
      {status === 'fout' && <Alert variant="danger">De video kon niet worden afgespeeld. Probeer opnieuw of kies een ander bestand.</Alert>}
      {(onlineBeschikbaar.data || sporen.length > 0) && <div className="d-flex flex-wrap gap-2 mb-2">
        {sporen.length > 0 && <Form.Select size="sm" className="w-auto" aria-label="Ondertitels" value={keuze} onChange={e => kies(e.target.value)}>
          <option value="">Ondertitels uit</option>
          {sporen.map(spoor => <option key={spoor.id} value={spoor.id}>{spoor.label}</option>)}
        </Form.Select>}
        {onlineBeschikbaar.data && <Button size="sm" variant="outline-secondary" disabled={online.isPending} onClick={() => online.mutate()}>
          {online.isPending ? 'Ondertitels zoeken…' : 'Zoek online ondertitels'}
        </Button>}
      </div>}
      {online.error && <Alert variant="warning">{online.error.message}</Alert>}
      {online.data?.length === 0 && <p role="status">Geen online ondertitels gevonden.</p>}
      <video ref={video} controls autoPlay playsInline className="w-100 rounded bg-black" style={{ maxHeight: '75vh' }} src={bron}
        onWaiting={() => zetStatus('bufferen')} onCanPlay={() => zetStatus('gereed')} onPlaying={() => zetStatus('gereed')}
        onError={() => zetStatus('fout')}>
        {sporen.map(spoor => <track key={spoor.id} data-spoor={spoor.id} kind="subtitles" src={spoor.url}
          srcLang={spoor.taal ?? undefined} label={spoor.label} default={keuze === spoor.id} />)}
        Je browser kan deze video niet afspelen.
      </video>
    </>
  )
}
