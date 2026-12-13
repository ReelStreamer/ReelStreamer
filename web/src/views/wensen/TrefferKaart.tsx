// Een TMDB-treffer als kaart, in dezelfde vorm als de spots eromheen.
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { Badge, Button, Card } from 'react-bootstrap'
import type { Treffer } from './Treffers'

const TrefferKaart = ({ treffer: t, bezig, voegToe }: { treffer: Treffer; bezig: boolean; voegToe: () => void }) => (
  <Card className="spotkaart text-white" style={{ '--v': 0.67, '--kleur': '#64748b' } as CSSProperties}>
    {t.poster
      ? <Card.Img src={t.poster} alt="" loading="lazy" referrerPolicy="no-referrer" />
      : <div className="spotkaart-leeg" aria-hidden="true">{t.titel.charAt(0)}</div>}
    <Card.ImgOverlay className="d-flex flex-column p-2">
      <Link to={`/titel/${t.soort}/${t.tmdbId}`} className="stretched-link" aria-label={`Open ${t.titel}`} />
      <div className="d-flex mb-auto"><Badge bg="secondary">{t.soort === 'serie' ? 'Serie' : 'Film'}</Badge></div>
      {t.releaseDatum && <small className="opacity-75">Verschijnt: {new Date(t.releaseDatum).toLocaleDateString('nl-NL')}</small>}
      <Card.Title as="h3" className="spotkaart-titel mb-1" title={t.omschrijving || t.titel}>{t.titel}{t.jaar ? ` (${t.jaar})` : ''}</Card.Title>
      <div className="d-flex align-items-center gap-1 flex-wrap spotkaart-knoppen">
        {t.spot && <Link className="btn btn-sm btn-success kaart-pil" to={`/detail/${encodeURIComponent(t.spot)}`}>In de spots</Link>}
        <Button size="sm" className="kaart-pil" variant={t.wensId ? 'secondary' : 'primary'} disabled={Boolean(t.wensId) || bezig} onClick={voegToe}>
          {t.wensId ? 'Staat op de lijst' : 'Op wensenlijst'}
        </Button>
      </div>
    </Card.ImgOverlay>
  </Card>
)

export default TrefferKaart
