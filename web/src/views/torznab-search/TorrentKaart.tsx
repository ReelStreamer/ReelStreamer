import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { Badge, Button, Card } from 'react-bootstrap'
import { datum } from '@/views/spots/soort'
import { torrentGrootte, type TorrentTreffer } from './gegevens'

export function TorrentPoster({ poster }: { poster?: string | null }) {
  const [mislukt, zetMislukt] = useState(false)
  return poster && !mislukt
    ? <Card.Img src={poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => zetMislukt(true)} />
    : <div className="spotkaart-leeg text-secondary py-5" aria-hidden="true">
        <svg className="sa-icon kaart-icoon" width="64" height="64"><use href="/icons/sprite.svg#film" /></svg>
      </div>
}

export default function TorrentKaart({ treffer, poster, detail, speel }: {
  treffer: TorrentTreffer
  poster?: string | null
  detail: string
  speel?: () => void
}) {
  return (
    <Card as="article" className="spotkaart text-white" style={{ '--v': 0.7, '--kleur': '#f97316' } as CSSProperties}>
      <TorrentPoster key={poster} poster={poster} />
      <Card.ImgOverlay className="d-flex flex-column p-2">
        <Link to={detail} className="position-absolute top-0 start-0 w-100 h-100 stretched-link" aria-label={`Open ${treffer.titel}`} />
        <div className="d-flex align-items-start gap-1">
          <Badge bg="dark" className="text-truncate">{treffer.bron}</Badge>
          {treffer.grootte !== null && <Badge bg="dark" className="ms-auto">{torrentGrootte(treffer.grootte)}</Badge>}
        </div>
        <div className="d-flex flex-wrap gap-1 mt-2 mb-auto">
          {treffer.seeders !== null && <Badge bg="success">{treffer.seeders} seeders</Badge>}
          {treffer.leechers !== null && <Badge bg="dark">{treffer.leechers} leechers</Badge>}
        </div>
        {treffer.datum && <small className="opacity-75">{datum(treffer.datum)}</small>}
        <Card.Title as="h2" className="spotkaart-titel mb-1" title={treffer.titel}>{treffer.titel}</Card.Title>
        <div className="d-flex justify-content-end spotkaart-knoppen">
          {speel && <Button size="sm" variant="success" className="kaart-pil" aria-label={`Speel ${treffer.titel}`} onClick={speel}>▶ Speel</Button>}
        </div>
      </Card.ImgOverlay>
    </Card>
  )
}
