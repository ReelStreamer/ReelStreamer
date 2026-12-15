import { vertaalTaal } from '@/taal'
import { Link } from 'react-router'
import { Alert, Badge, Button, Card, Col, Row, Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import Paneel from '@/ui/Paneel'
import { Icoon } from '@/views/detail/gedeeld'
import { datum } from '@/views/spots/soort'
import { TorrentPoster } from './TorrentKaart'
import { torrentGrootte, type TorrentMetadata, type TorrentTreffer } from './gegevens'
import type { ReactNode } from 'react'
import { useTorrentMetadata } from './useTorrentMetadata'

type Props = {
  treffer: TorrentTreffer
  kandidaat?: TorrentMetadata
  terug: string
  vorige?: string
  volgende?: string
  kanSpelen: boolean
  bezig: boolean
  fout: string
  speel: () => void
  speler?: ReactNode
  controleer: () => void
  controleBezig: boolean
  controleResultaat?: { streambaar: boolean; bestand?: string; verbondenPeers: number; testBytes: number; duurMs: number; bytesPerSeconde: number; melding: string }
  controleFout: string
}

export default function TorrentDetails({ treffer, kandidaat, terug, vorige, volgende, kanSpelen, bezig, fout, speel, speler, controleer, controleBezig, controleResultaat, controleFout }: Props) {
  const metadata = useTorrentMetadata(treffer, kandidaat, true)
  const titel = metadata?.titel ?? treffer.titel
  const omschrijving = metadata?.omschrijving || metadata?.overzicht
  const cijfer = metadata?.cijfer ?? metadata?.waardering
  const imdb = metadata?.imdbId ?? treffer.imdbId
  return (
    <div className="content-wrapper detail">
      <PageMeta title={titel} />
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <Badge bg="primary">{vertaalTaal('auto.torrent_eb9280a5')}</Badge>
        <h1 className="h4 fw-bold mb-0 me-auto text-break">
          {titel}{metadata?.jaar ? <span className="text-muted fw-normal"> ({metadata.jaar})</span> : null}
        </h1>
        <div className="d-flex gap-2 flex-shrink-0">
          {vorige && <Link className="btn btn-sm btn-outline-secondary" to={vorige}><Icoon naam="chevron-left" /> {vertaalTaal('auto.vorige_3f9ac2f3')}</Link>}
          {volgende && <Link className="btn btn-sm btn-outline-secondary" to={volgende}>{vertaalTaal('auto.volgende_2c6c48c3')} <Icoon naam="chevron-right" /></Link>}
          <Link className="btn btn-sm btn-outline-secondary" to={terug} aria-label={vertaalTaal('auto.sluiten_dc802a5b')}><Icoon naam="x" /></Link>
        </div>
      </div>
      <Card className="mb-3 shadow-sm">
        <Card.Body className="d-flex flex-wrap align-items-center gap-3 py-2">
          <span><span className="text-muted">{vertaalTaal('auto.bron_b35754e0')}</span> {treffer.bron}</span>
          <span><Icoon naam="box" /> <span className="text-muted">{vertaalTaal('auto.grootte_608818f5')}</span> {torrentGrootte(treffer.grootte)}</span>
          {treffer.datum && <span><Icoon naam="calendar" /> <span className="text-muted">{vertaalTaal('auto.datum_56f3988c')}</span> {datum(treffer.datum)}</span>}
          {treffer.seeders !== null && <span><span className="text-muted">{vertaalTaal('auto.seeders_655c9898')}</span> {treffer.seeders}</span>}
          {treffer.leechers !== null && <span><span className="text-muted">{vertaalTaal('auto.leechers_87a5ef16')}</span> {treffer.leechers}</span>}
          {cijfer != null && <span><span className="text-muted">{vertaalTaal('auto.tmdb_d37e2318')}</span> {cijfer.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}</span>}
          {imdb && <a href={`https://www.imdb.com/title/${encodeURIComponent(imdb)}/`} target="_blank" rel="noreferrer">{vertaalTaal('auto.imdb_ed38ecad')}</a>}
          <div className="d-flex flex-wrap gap-2 ms-auto">
            {kanSpelen && <Button variant="outline-info" size="sm" disabled={controleBezig} onClick={controleer}>
              {controleBezig ? <Spinner size="sm" className="me-1" /> : null}{controleBezig ? vertaalTaal('auto.testen_090d7a84') : vertaalTaal('auto.controleer_streambaarheid_bfba04c2')}
            </Button>}
            {kanSpelen && <Button variant="success" size="sm" disabled={bezig} onClick={speel}>
              {bezig ? <Spinner size="sm" className="me-1" /> : <Icoon naam="play" />} {bezig ? vertaalTaal('auto.torrent_ophalen_864bbcd4') : vertaalTaal('auto.afspelen_e7ed44a7')}
            </Button>}
            <Button as="a" href={treffer.downloadUrl} target="_blank" rel="noreferrer" variant="outline-primary" size="sm">{vertaalTaal('auto.open_bron_4715b0f6')}</Button>
          </div>
        </Card.Body>
      </Card>
      {fout && <Alert variant="danger">{fout}</Alert>}
      {controleFout && <Alert variant="danger">{controleFout}</Alert>}
      {controleResultaat && <Alert variant={controleResultaat.streambaar ? "success" : "warning"}>
        <strong>{controleResultaat.streambaar ? vertaalTaal('auto.streambaar_9357d1ff') : vertaalTaal('auto.niet_streambaar_aangetoond_d11e7817')}</strong>: {controleResultaat.melding}
        {' '}{vertaalTaal('auto.peers_57b45bbc')} {controleResultaat.verbondenPeers}{vertaalTaal('auto.test_bef5cdc4')} {(controleResultaat.testBytes / 1024).toLocaleString('nl-NL', { maximumFractionDigits: 0 })} {vertaalTaal('auto.kb_in_4aaf7b47')} {(controleResultaat.duurMs / 1000).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} {vertaalTaal('auto.s_f60c4582')}
        {controleResultaat.bytesPerSeconde > 0 && ` · ${(controleResultaat.bytesPerSeconde / 1024).toLocaleString('nl-NL', { maximumFractionDigits: 0 })} KB/s`}
        {controleResultaat.bestand && ` · ${controleResultaat.bestand}`}
      </Alert>}
      <Row className="g-3">
        <Col lg={4} xxl={3}>
          <Card className="detail-poster">
            <TorrentPoster key={metadata?.poster} poster={metadata?.poster} />
          </Card>
        </Col>
        <Col lg={8} xxl={9}>
          {speler}
          {metadata && (omschrijving || Boolean(metadata.genres?.length) || metadata.duur || metadata.trailer) && <Paneel titel="Titelinformatie" bijschrift="van TMDB" className="d-grid gap-2">
            {omschrijving && <p className="mb-0">{omschrijving}</p>}
            {!!metadata.genres?.length && <span>{metadata.genres.join(' · ')}</span>}
            {metadata.duur && <span>{metadata.duur} {vertaalTaal('auto.min_c98f4557')}</span>}
            {metadata.trailer && <a href={metadata.trailer} target="_blank" rel="noreferrer">{vertaalTaal('auto.trailer_98cc1480')}</a>}
          </Paneel>}
          <Paneel titel="Torrentgegevens">
            <p className={treffer.beschrijving ? "fw-semibold text-break" : "fw-semibold text-break mb-0"}>{treffer.titel}</p>
            {treffer.beschrijving && <p className="mb-0 text-break" style={{ whiteSpace: 'pre-line' }}>{treffer.beschrijving.replace(/<br\s*\/?>/gi, '\n')}</p>}
          </Paneel>
        </Col>
      </Row>
    </div>
  )
}
