// TMDB, IMDb, Rotten Tomatoes en de verschijningsdatum: dezelfde regel op de titelpagina en bij een spot.
import { Badge } from 'react-bootstrap'

export type TitelCijferGegevens = {
  cijfer: number | null; imdbId: string | null; releaseDatum: string | null; omschrijving?: string | null
  cijfers?: { imdb: number | null; critici: number | null; publiek: number | null }
}

type ZichtbareCijfers = { tmdb?: boolean; imdb?: boolean; verschijningsdatum?: boolean }

const TitelCijfers = ({ titel: t, velden = {} }: { titel: TitelCijferGegevens; velden?: ZichtbareCijfers }) => (
  <>
    {velden.tmdb !== false && t.cijfer !== null && t.cijfer > 0 && <span><Badge bg="info">TMDB</Badge> {Math.round(t.cijfer * 10)}%</span>}
    {velden.imdb !== false && t.imdbId && <span><a className="badge bg-warning text-dark" href={`https://www.imdb.com/title/${encodeURIComponent(t.imdbId)}/`} target="_blank" rel="noreferrer">IMDb</a>{t.cijfers?.imdb != null && ` ${t.cijfers.imdb.toLocaleString('nl-NL', { minimumFractionDigits: 1 })}`}</span>}
    {t.cijfers?.critici != null && <span title="Rotten Tomatoes: critici"><span role="img" aria-label="Critici">🍅</span> {t.cijfers.critici}%</span>}
    {t.cijfers?.publiek != null && <span title="Rotten Tomatoes: publiek"><span role="img" aria-label="Publiek">🍿</span> {t.cijfers.publiek}%</span>}
    {velden.verschijningsdatum !== false && t.releaseDatum && <span className="small">Verschijnt: {new Date(t.releaseDatum).toLocaleDateString('nl-NL')}</span>}
  </>
)

export default TitelCijfers
