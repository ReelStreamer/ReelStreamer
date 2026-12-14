import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, Form, Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import { haal } from '@/api/client'

type Treffer = { id: string; titel: string; bron: string; downloadUrl: string; magnetUrl: string | null; grootte: number | null; seeders: number | null; leechers: number | null; beschrijving: string | null; datum: string | null }
type ZoekAntwoord = { resultaten: Treffer[]; fouten: string[] }
type TorrentBestand = { index: number; naam: string; grootte: number; contentType: string }
type TorrentInfo = { hash: string; titel: string; bestanden: TorrentBestand[] }

const grootte = (bytes: number | null) => {
  if (bytes === null || bytes < 0) return 'Onbekend formaat'
  const eenheden = ['B', 'KB', 'MB', 'GB', 'TB']
  let waarde = bytes, nr = 0
  while (waarde >= 1024 && nr < eenheden.length - 1) { waarde /= 1024; nr++ }
  return `${waarde.toLocaleString('nl-NL', { maximumFractionDigits: nr === 0 ? 0 : 1 })} ${eenheden[nr]}`
}

export default function TorznabSearchPagina() {
  const streamer = useQuery({ queryKey: ['plugin-beschikbaar', 'torrreelstreamer'], queryFn: async () => (await fetch('/api/plugin/torrreelstreamer/beschikbaar')).ok, retry: false, staleTime: 30_000 })
  const [tekst, zetTekst] = useState('')
  const [gezocht, zetGezocht] = useState('')
  const [antwoord, zetAntwoord] = useState<ZoekAntwoord | null>(null)
  const [laden, zetLaden] = useState(false)
  const [fout, zetFout] = useState('')
  const [torrent, zetTorrent] = useState<TorrentInfo | null>(null)
  const [bestand, zetBestand] = useState(0)
  const [toevoegen, zetToevoegen] = useState('')

  async function zoek(e: FormEvent) {
    e.preventDefault()
    const q = tekst.trim()
    if (q.length < 2) return
    zetGezocht(q); zetAntwoord(null); zetFout(''); zetTorrent(null); zetLaden(true)
    try { zetAntwoord(await haal<ZoekAntwoord>(`/api/plugin/torznabsearch/zoeken?tekst=${encodeURIComponent(q)}`)) }
    catch (x) { zetFout(x instanceof Error ? x.message : 'Zoeken is mislukt.') }
    finally { zetLaden(false) }
  }

  async function start(treffer: Treffer) {
    if (!treffer.magnetUrl) return
    zetToevoegen(treffer.id); zetFout('')
    try {
      const info = await haal<TorrentInfo>('/api/plugin/torrreelstreamer/toevoegen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link: treffer.magnetUrl }) })
      zetTorrent(info); zetBestand(info.bestanden.find(f => /\.(mkv|mp4|m4v|avi|webm|mov)$/i.test(f.naam))?.index ?? 0)
    } catch (x) { zetFout(x instanceof Error ? x.message : 'Torrent toevoegen is mislukt.') }
    finally { zetToevoegen('') }
  }

  async function stop() {
    if (!torrent) return
    try { await haal<void>(`/api/plugin/torrreelstreamer/stop/${encodeURIComponent(torrent.hash)}`, { method: 'POST' }); zetTorrent(null) }
    catch (x) { zetFout(x instanceof Error ? x.message : 'Stream stoppen is mislukt.') }
  }

  const streamUrl = torrent ? `/api/plugin/torrreelstreamer/stream/${encodeURIComponent(torrent.hash)}/${bestand}` : ''

  return (
    <div className="content-wrapper">
      <PageMeta title="TorznabSearch" />
      <h1 className="subheader-title">TorznabSearch</h1>
      {streamer.data === false && <Alert variant="info">Installeer en start de plugin TorrReelStreamer om magnetlinks af te spelen.</Alert>}
      <Card className="mb-3"><Card.Body>
        <Card.Title>Zoek in torrentbronnen</Card.Title>
        <Form className="d-flex gap-2" onSubmit={zoek}>
          <Form.Control className="flex-grow-1" type="search" aria-label="Zoekterm" placeholder="Film, serie of andere titel" value={tekst} onChange={e => zetTekst(e.target.value)} />
          <Button type="submit" disabled={laden || tekst.trim().length < 2}>{laden ? <><Spinner size="sm" className="me-2" />Zoeken…</> : 'Zoeken'}</Button>
        </Form>
      </Card.Body></Card>

      {fout && <Alert variant="danger">{fout}</Alert>}
      {antwoord?.fouten.map((melding, i) => <Alert key={i} variant="warning">{melding}</Alert>)}
      {gezocht && antwoord && <p className="text-muted">{antwoord.resultaten.length} resultaten voor “{gezocht}”.</p>}
      {gezocht && antwoord?.resultaten.length === 0 && <Card body>Geen resultaten gevonden.</Card>}

      <div className="d-grid gap-2">
        {antwoord?.resultaten.map(t => (
          <Card key={`${t.bron}-${t.id}`}>
            <Card.Body className="d-flex flex-wrap align-items-center gap-3">
              <div className="flex-grow-1">
                <div className="fw-semibold">{t.titel}</div>
                <div className="small text-muted d-flex flex-wrap gap-2 mt-1">
                  <span>{t.bron}</span><span>{grootte(t.grootte)}</span>
                  {t.seeders !== null && <Badge bg="success">Seeders {t.seeders}</Badge>}
                  {t.leechers !== null && <Badge bg="secondary">Leechers {t.leechers}</Badge>}
                  {t.datum && <span>{new Date(t.datum).toLocaleDateString('nl-NL')}</span>}
                </div>
              </div>
              {t.magnetUrl && streamer.data !== false ? <Button size="sm" disabled={toevoegen === t.id || streamer.isPending} onClick={() => void start(t)}>{toevoegen === t.id ? 'Torrent ophalen…' : 'Afspelen'}</Button>
                : <a className="btn btn-sm btn-outline-secondary" href={t.downloadUrl} target="_blank" rel="noreferrer">Open bron</a>}
            </Card.Body>
          </Card>
        ))}
      </div>

      {torrent && <Card className="mt-4"><Card.Body>
        <div className="d-flex align-items-center justify-content-between gap-2 mb-3"><Card.Title className="mb-0">{torrent.titel}</Card.Title><Button size="sm" variant="outline-secondary" onClick={() => void stop()}>Stream stoppen</Button></div>
        {torrent.bestanden.length > 1 && <Form.Select className="mb-3" aria-label="Torrentbestand" value={bestand} onChange={e => zetBestand(Number(e.target.value))}>
          {torrent.bestanden.map(f => <option key={f.index} value={f.index}>{f.naam} · {grootte(f.grootte)}</option>)}
        </Form.Select>}
        {torrent.bestanden.length > 0 ? <video key={streamUrl} controls playsInline className="w-100 rounded" style={{ maxHeight: '75vh', background: '#000' }} src={streamUrl}>Je browser kan deze video niet afspelen.</video>
          : <Alert variant="info">De torrent bevat nog geen bestanden of heeft geen metadata teruggegeven.</Alert>}
      </Card.Body></Card>}
    </div>
  )
}
