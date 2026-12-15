import { vertaalTaal } from '@/taal'
import { useState, type CSSProperties, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import { haal } from '@/api/client'
import TorrentKaart from './TorrentKaart'
import TorrentDetails from './TorrentDetails'
import TorrentVideo from './TorrentVideo'
import { bijbehorendeMetadata, torrentGrootte, type TorrentMetadata, type TorrentTreffer } from './gegevens'
import { torrentDetailAdres, useTorznabZoeken } from './zoeken'

type TorrentBestand = { index: number; naam: string; grootte: number; contentType: string }
type TorrentInfo = { hash: string; titel: string; bestanden: TorrentBestand[] }
type TorrentProef = { streambaar: boolean; bestand?: string; verbondenPeers: number; testBytes: number; duurMs: number; bytesPerSeconde: number; melding: string }

const zoekenUrl = '/api/plugin/torznabsearch'
const spelerUrl = '/api/plugin/torrreelstreamer'
const legeMetadata: TorrentMetadata[] = []

export default function TorznabSearchPagina() {
  const [params, zetParams] = useSearchParams()
  const navigeer = useNavigate()
  const gezocht = params.get('tekst') ?? ''
  const zoekparams = new URLSearchParams(gezocht ? { tekst: gezocht } : {})
  const terug = `/torznab-search${gezocht ? `?${zoekparams}` : ''}`
  const streamer = useQuery({ queryKey: ['plugin-beschikbaar', 'torrreelstreamer'], queryFn: async () => (await fetch(`${spelerUrl}/beschikbaar`)).ok, retry: false, staleTime: 30_000 })
  const zoek = useTorznabZoeken(gezocht)
  const metadata = useQuery({
    queryKey: ['torznab-metadata', gezocht],
    queryFn: ({ signal }) => {
      const tekst = gezocht.replace(/\s+\(?(?:19|20)\d{2}\)?\s*$/, '').trim() || gezocht
      return haal<TorrentMetadata[] | undefined>(`${zoekenUrl}/metadata?${new URLSearchParams({ tekst })}`, { signal }).then(items => items ?? legeMetadata)
    },
    enabled: Boolean(zoek.data?.resultaten.length),
    staleTime: 15 * 60_000,
    retry: false,
  })
  const [bestand, zetBestand] = useState(0)
  const [gestopt, zetGestopt] = useState<string>()
  const start = useMutation({
    mutationFn: (treffer: TorrentTreffer) => haal<TorrentInfo>(`${spelerUrl}/toevoegen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ link: treffer.magnetUrl ?? treffer.downloadUrl }),
    }),
    onSuccess: info => {
      zetGestopt(undefined)
      zetBestand(info.bestanden.find(f => /\.(mkv|mp4|m4v|avi|webm|mov)$/i.test(f.naam))?.index ?? 0)
    },
  })
  const controleer = useMutation({
    mutationFn: (treffer: TorrentTreffer) => haal<TorrentProef>(`${spelerUrl}/controleren`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ link: treffer.magnetUrl ?? treffer.downloadUrl }),
    }),
  })
  const stop = useMutation({
    mutationFn: (hash: string) => haal<void>(`${spelerUrl}/stop/${encodeURIComponent(hash)}`, { method: 'POST' }),
    onSuccess: (_, hash) => zetGestopt(hash),
  })
  const resultaten = zoek.data?.resultaten ?? []
  const detail = params.has('torrent')
  const treffer = resultaten.filter(t => t.titel === params.get('torrent') && t.bron === params.get('bron'))[Number(params.get('versie') ?? 0)]
  const gekozen = resultaten.indexOf(treffer)

  function zoekOpTitel(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const invoer = new FormData(e.currentTarget).get('tekst')
    const tekst = typeof invoer === 'string' ? invoer.trim() : ''
    if (tekst.length < 2) return
    if (tekst === gezocht) void zoek.refetch()
    else zetParams({ tekst })
  }

  if (treffer) {
    const zelfdeTorrent = start.variables?.downloadUrl === treffer.downloadUrl
    const huidigeTorrent = zelfdeTorrent ? start.data : undefined
    const torrent = huidigeTorrent?.hash !== gestopt ? huidigeTorrent : undefined
    const streamUrl = torrent ? `${spelerUrl}/stream/${encodeURIComponent(torrent.hash)}/${bestand}` : ''
    return <TorrentDetails
      treffer={treffer}
      kandidaat={bijbehorendeMetadata(treffer.titel, metadata.data ?? legeMetadata)}
      terug={terug}
      vorige={gekozen > 0 ? torrentDetailAdres(gezocht, resultaten, gekozen - 1) : undefined}
      volgende={gekozen + 1 < resultaten.length ? torrentDetailAdres(gezocht, resultaten, gekozen + 1) : undefined}
      kanSpelen={streamer.data === true}
      bezig={start.isPending}
      fout={(zelfdeTorrent ? start.error?.message : undefined)
        ?? (stop.variables === huidigeTorrent?.hash ? stop.error?.message : undefined) ?? ''}
      speel={() => start.mutate(treffer)}
      controleer={() => controleer.mutate(treffer)}
      controleBezig={controleer.isPending}
      controleResultaat={controleer.variables?.downloadUrl === treffer.downloadUrl ? controleer.data : undefined}
      controleFout={controleer.variables?.downloadUrl === treffer.downloadUrl ? controleer.error?.message ?? '' : ''}
      speler={torrent && <Card body className="mb-3">
        <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
          <Card.Title className="mb-0">{torrent.titel}</Card.Title>
          <Button size="sm" variant="outline-secondary" disabled={stop.isPending} onClick={() => stop.mutate(torrent.hash)}>{vertaalTaal('auto.stream_stoppen_be5935da')}</Button>
        </div>
        {torrent.bestanden.length > 1 && <Form.Select className="mb-3" aria-label={vertaalTaal('auto.torrentbestand_fd763410')} value={bestand} onChange={e => zetBestand(Number(e.target.value))}>
          {torrent.bestanden.map(f => <option key={f.index} value={f.index}>{f.naam} · {torrentGrootte(f.grootte)}</option>)}
        </Form.Select>}
        {torrent.bestanden.length > 0
          ? <TorrentVideo key={streamUrl} bron={streamUrl} />
          : <Alert variant="info">{vertaalTaal('auto.de_torrent_bevat_nog_geen_bestanden_of_heeft_geen_me_7cdb98be')}</Alert>}
      </Card>}
    />
  }

  return (
    <div className="content-wrapper">
      <PageMeta title={vertaalTaal('auto.torznabsearch_8f89ab2d')} />
      <div className="d-flex flex-wrap align-items-baseline gap-3 mb-3">
        <h1 className="subheader-title mb-0">{vertaalTaal('auto.torznabsearch_8f89ab2d')}</h1>
        {zoek.data && <span className="text-muted">{resultaten.length.toLocaleString('nl-NL')} {vertaalTaal('auto.resultaten_ab3bf0d6')}</span>}
      </div>
      <Form className="d-flex gap-2 mb-3" onSubmit={zoekOpTitel} key={gezocht}>
        <Form.Control type="search" name="tekst" aria-label={vertaalTaal('auto.zoekterm_62debdb4')} placeholder={vertaalTaal('auto.film_serie_of_andere_titel_a10c9e4f')} defaultValue={gezocht} minLength={2} maxLength={200} required />
        <Button type="submit" disabled={zoek.isFetching}>{vertaalTaal('auto.zoeken_23d150c5')}</Button>
      </Form>
      {streamer.data === false && <Alert variant="info">{vertaalTaal('auto.installeer_en_start_de_plugin_torrreelstreamer_om_to_142fa679')}</Alert>}
      {zoek.error && <Alert variant="danger">{zoek.error.message}</Alert>}
      {zoek.data?.fouten.map(melding => <Alert key={melding} variant="warning">{melding}</Alert>)}
      {zoek.isFetching && <Spinner animation="border" size="sm" role="status" aria-label={vertaalTaal('auto.torrents_zoeken_7ee1bf6a')} />}
      {detail && !zoek.isFetching && !zoek.error && <Alert variant="warning">{vertaalTaal('auto.torrent_niet_gevonden_12f15c73')} <Link to={terug}>{vertaalTaal('auto.terug_naar_de_resultaten_b903596c')}</Link></Alert>}
      {zoek.data && resultaten.length === 0 && <Card body>{vertaalTaal('auto.geen_resultaten_gevonden_f33c6cb9')}</Card>}
      <div className="spotwand" style={{ '--hoogte': '22rem' } as CSSProperties}>
        {resultaten.map((t, index) => {
          const adres = torrentDetailAdres(gezocht, resultaten, index)
          return <TorrentKaart key={t.downloadUrl} treffer={t} detail={adres}
            kandidaat={bijbehorendeMetadata(t.titel, metadata.data ?? legeMetadata)}
            speel={streamer.data === true ? () => { void navigeer(adres); start.mutate(t) } : undefined} />
        })}
      </div>
    </div>
  )
}
