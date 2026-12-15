import { Link } from 'react-router'
import { Alert, Badge, Button, Card, Col, Row, Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import Paneel from '@/ui/Paneel'
import { Icoon } from '@/views/detail/gedeeld'
import { datum } from '@/views/spots/soort'
import { TorrentPoster } from './TorrentKaart'
import { torrentGrootte, type TorrentMetadata, type TorrentTreffer } from './gegevens'
import type { ReactNode } from 'react'

type Props = {
  treffer: TorrentTreffer
  metadata?: TorrentMetadata
  terug: string
  vorige?: string
  volgende?: string
  kanSpelen: boolean
  bezig: boolean
  fout: string
  speel: () => void
  speler?: ReactNode
}

export default function TorrentDetails({ treffer, metadata, terug, vorige, volgende, kanSpelen, bezig, fout, speel, speler }: Props) {
  const titel = metadata?.titel ?? treffer.titel
  const omschrijving = metadata?.omschrijving || treffer.beschrijving
  return (
    <div className="content-wrapper detail">
      <PageMeta title={titel} />
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <Badge bg="primary">Torrent</Badge>
        <h1 className="h4 fw-bold mb-0 me-auto text-break">
          {titel}{metadata?.jaar ? <span className="text-muted fw-normal"> ({metadata.jaar})</span> : null}
        </h1>
        <div className="d-flex gap-2 flex-shrink-0">
          {vorige && <Link className="btn btn-sm btn-outline-secondary" to={vorige}><Icoon naam="chevron-left" /> Vorige</Link>}
          {volgende && <Link className="btn btn-sm btn-outline-secondary" to={volgende}>Volgende <Icoon naam="chevron-right" /></Link>}
          <Link className="btn btn-sm btn-outline-secondary" to={terug} aria-label="Sluiten"><Icoon naam="x" /></Link>
        </div>
      </div>
      <Card className="mb-3 shadow-sm">
        <Card.Body className="d-flex flex-wrap align-items-center gap-3 py-2">
          <span><span className="text-muted">Bron</span> {treffer.bron}</span>
          <span><Icoon naam="box" /> <span className="text-muted">Grootte</span> {torrentGrootte(treffer.grootte)}</span>
          {treffer.datum && <span><Icoon naam="calendar" /> <span className="text-muted">Datum</span> {datum(treffer.datum)}</span>}
          {treffer.seeders !== null && <span><span className="text-muted">Seeders</span> {treffer.seeders}</span>}
          {treffer.leechers !== null && <span><span className="text-muted">Leechers</span> {treffer.leechers}</span>}
          <div className="d-flex flex-wrap gap-2 ms-auto">
            {kanSpelen && <Button variant="success" size="sm" disabled={bezig} onClick={speel}>
              {bezig ? <Spinner size="sm" className="me-1" /> : <Icoon naam="play" />} {bezig ? 'Torrent ophalen…' : 'Afspelen'}
            </Button>}
            <Button as="a" href={treffer.downloadUrl} target="_blank" rel="noreferrer" variant="outline-primary" size="sm">Open bron</Button>
          </div>
        </Card.Body>
      </Card>
      {fout && <Alert variant="danger">{fout}</Alert>}
      <Row className="g-3">
        <Col lg={4} xxl={3}>
          <Card className="detail-poster">
            <TorrentPoster key={metadata?.poster} poster={metadata?.poster} />
          </Card>
        </Col>
        <Col lg={8} xxl={9}>
          {speler}
          <Paneel titel="Torrentgegevens">
            <p className={omschrijving ? 'fw-semibold text-break' : 'fw-semibold text-break mb-0'}>{treffer.titel}</p>
            {omschrijving && <p className="mb-0 text-break">{omschrijving}</p>}
          </Paneel>
        </Col>
      </Row>
    </div>
  )
}
