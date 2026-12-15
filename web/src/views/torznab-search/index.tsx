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

type ZoekAntwoord = { resultaten: TorrentTreffer[]; fouten: string[] }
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
  const zoek = useQuery({
    queryKey: ['torznab-zoeken', gezocht],
    queryFn: ({ signal }) => haal<ZoekAntwoord>(`${zoekenUrl}/zoeken?${zoekparams}`, { signal }),
    enabled: gezocht.length >= 2,
    staleTime: 60_000,
    retry: false,
  })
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
  const gelijk = (a: TorrentTreffer, b: TorrentTreffer) => a.titel === b.titel && a.bron === b.bron
  const treffer = resultaten.filter(t => t.titel === params.get('torrent') && t.bron === params.get('bron'))[Number(params.get('versie') ?? 0)]
  const gekozen = resultaten.indexOf(treffer)

  function detailAdres(t: TorrentTreffer, index: number) {
    const adres = new URLSearchParams({ tekst: gezocht, torrent: t.titel, bron: t.bron })
    const versie = resultaten.slice(0, index).filter(ander => gelijk(ander, t)).length
    if (versie) adres.set('versie', String(versie))
    return `/torznab-search?${adres}`
  }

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
      vorige={resultaten[gekozen - 1] && detailAdres(resultaten[gekozen - 1], gekozen - 1)}
      volgende={resultaten[gekozen + 1] && detailAdres(resultaten[gekozen + 1], gekozen + 1)}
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
          <Button size="sm" variant="outline-secondary" disabled={stop.isPending} onClick={() => stop.mutate(torrent.hash)}>Stream stoppen</Button>
        </div>
        {torrent.bestanden.length > 1 && <Form.Select className="mb-3" aria-label="Torrentbestand" value={bestand} onChange={e => zetBestand(Number(e.target.value))}>
          {torrent.bestanden.map(f => <option key={f.index} value={f.index}>{f.naam} · {torrentGrootte(f.grootte)}</option>)}
        </Form.Select>}
        {torrent.bestanden.length > 0
          ? <TorrentVideo key={streamUrl} bron={streamUrl} />
          : <Alert variant="info">De torrent bevat nog geen bestanden of heeft geen metadata teruggegeven.</Alert>}
      </Card>}
    />
  }

  return (
    <div className="content-wrapper">
      <PageMeta title="TorznabSearch" />
      <div className="d-flex flex-wrap align-items-baseline gap-3 mb-3">
        <h1 className="subheader-title mb-0">TorznabSearch</h1>
        {zoek.data && <span className="text-muted">{resultaten.length.toLocaleString('nl-NL')} resultaten</span>}
      </div>
      <Form className="d-flex gap-2 mb-3" onSubmit={zoekOpTitel} key={gezocht}>
        <Form.Control type="search" name="tekst" aria-label="Zoekterm" placeholder="Film, serie of andere titel" defaultValue={gezocht} minLength={2} maxLength={200} required />
        <Button type="submit" disabled={zoek.isFetching}>Zoeken</Button>
      </Form>
      {streamer.data === false && <Alert variant="info">Installeer en start de plugin TorrReelStreamer om torrents af te spelen.</Alert>}
      {zoek.error && <Alert variant="danger">{zoek.error.message}</Alert>}
      {zoek.data?.fouten.map(melding => <Alert key={melding} variant="warning">{melding}</Alert>)}
      {zoek.isFetching && <Spinner animation="border" size="sm" role="status" aria-label="Torrents zoeken" />}
      {detail && !zoek.isFetching && !zoek.error && <Alert variant="warning">Torrent niet gevonden. <Link to={terug}>Terug naar de resultaten</Link></Alert>}
      {zoek.data && resultaten.length === 0 && <Card body>Geen resultaten gevonden.</Card>}
      <div className="spotwand" style={{ '--hoogte': '22rem' } as CSSProperties}>
        {resultaten.map((t, index) => {
          const adres = detailAdres(t, index)
          return <TorrentKaart key={t.downloadUrl} treffer={t} detail={adres}
            kandidaat={bijbehorendeMetadata(t.titel, metadata.data ?? legeMetadata)}
            speel={streamer.data === true ? () => { void navigeer(adres); start.mutate(t) } : undefined} />
        })}
      </div>
    </div>
  )
}
