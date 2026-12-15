// TMDB, IMDb, Rotten Tomatoes en de verschijningsdatum: dezelfde regel op de titelpagina en bij een spot.
import { vertaalTaal } from '@/taal'
import { Badge } from 'react-bootstrap'

export type TitelCijferGegevens = {
  cijfer: number | null; imdbId: string | null; releaseDatum: string | null; omschrijving?: string | null
  cijfers?: { imdb: number | null; critici: number | null; publiek: number | null }
}

type ZichtbareCijfers = { tmdb?: boolean; imdb?: boolean; verschijningsdatum?: boolean }

const TitelCijfers = ({ titel: t, velden = {} }: { titel: TitelCijferGegevens; velden?: ZichtbareCijfers }) => (
  <>
    {velden.tmdb !== false && t.cijfer !== null && t.cijfer > 0 && <span><Badge bg="info">{vertaalTaal('auto.tmdb_d37e2318')}</Badge> {Math.round(t.cijfer * 10)}%</span>}
    {velden.imdb !== false && t.imdbId && <span><a className="badge bg-warning text-dark" href={`https://www.imdb.com/title/${encodeURIComponent(t.imdbId)}/`} target="_blank" rel="noreferrer">{vertaalTaal('auto.imdb_ed38ecad')}</a>{t.cijfers?.imdb != null && ` ${t.cijfers.imdb.toLocaleString('nl-NL', { minimumFractionDigits: 1 })}`}</span>}
    {t.cijfers?.critici != null && <span title={vertaalTaal('auto.rotten_tomatoes_critici_4f1a6302')}><span role="img" aria-label={vertaalTaal('auto.critici_b0193e3c')}>🍅</span> {t.cijfers.critici}%</span>}
    {t.cijfers?.publiek != null && <span title={vertaalTaal('auto.rotten_tomatoes_publiek_1fabf37d')}><span role="img" aria-label={vertaalTaal('auto.publiek_6f4a297b')}>🍿</span> {t.cijfers.publiek}%</span>}
    {velden.verschijningsdatum !== false && t.releaseDatum && <span className="small">{vertaalTaal('auto.verschijnt_12048451')} {new Date(t.releaseDatum).toLocaleDateString('nl-NL')}</span>}
  </>
)

export default TitelCijfers
