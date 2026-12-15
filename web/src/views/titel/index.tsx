// De pagina van een film of serie uit TMDB: gegevens, cast, wensenlijst en de spots die er al zijn.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, ListGroup } from 'react-bootstrap'
import { ApiFout, haal } from '@/api/client'
import PageMeta from '@/components/PageMeta'
import { grootte } from '@/onderdelen/opmaak'
import TitelCijfers from '@/onderdelen/TitelCijfers'
import { WENSEN, wensToevoegen } from '@/views/wensen/Treffers'

type Titel = {
  tmdbId: number; soort: 'film' | 'serie'; titel: string; jaar: number | null; poster: string | null; achtergrond: string | null
  omschrijving: string; releaseDatum: string | null; duur: number | null; genres: string[]; regie: string[]; leeftijd: string | null
  cijfer: number | null; imdbId: string | null; trailer: string | null
  cast: { naam: string; rol: string | null; foto: string | null; id?: number | null }[]
  cijfers?: { imdb: number | null; critici: number | null; publiek: number | null }
  wensId: number | null; spots: { messageId: string; titel: string; grootte: number; datum: string }[]
}

const TitelPagina = () => {
  const { soort, id } = useParams()
  const cache = useQueryClient()
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState('')
  const q = useQuery({ queryKey: ['titel', soort, id], queryFn: () => haal<Titel>(`${WENSEN}/titel/${soort}/${id}`), retry: false })

  if (q.isLoading) return <div className="content-wrapper"><p role="status">{vertaalTaal('auto.gegevens_ophalen_efdd1376')}</p></div>
  if (!q.data) {
    const ontbreekt = q.error instanceof ApiFout && q.error.status === 503
    return <div className="content-wrapper"><Alert variant="warning">{ontbreekt ? <>{vertaalTaal('auto.de_plugin_wensenlijst_is_niet_geinstalleerd_affe7d9a')} <Link to="/plugins">{vertaalTaal('auto.naar_plugins_a8509ba7')}</Link></> : q.error?.message}</Alert></div>
  }
  const t = q.data

  const wissel = async () => {
    setBezig(true)
    setFout('')
    try {
      if (t.wensId) await haal<void>(`${WENSEN}/wensen/${t.wensId}`, { method: 'DELETE' })
      else await wensToevoegen({ titel: t.titel, soort: t.soort, jaar: t.jaar, tmdbId: t.tmdbId, poster: t.poster })
      await Promise.all([cache.invalidateQueries({ queryKey: ['wensen'] }), cache.invalidateQueries({ queryKey: ['wens-zoeken'] }), q.refetch()])
    } catch (e) {
      setFout((e as Error).message)
    } finally {
      setBezig(false)
    }
  }
  const feiten = [t.jaar, t.duur ? `${Math.floor(t.duur / 60) ? `${Math.floor(t.duur / 60)} u ` : ''}${t.duur % 60} min` : '', t.genres.join(', ')].filter(Boolean).join(' · ')

  return (
    <div className="content-wrapper">
      <PageMeta title={t.titel} />
      <Card className="mb-3 overflow-hidden" style={t.achtergrond ? { backgroundImage: `linear-gradient(rgba(20,22,26,.85), rgba(20,22,26,.85)), url("${encodeURI(t.achtergrond)}")`, backgroundSize: 'cover', backgroundPosition: 'center', color: '#fff' } : undefined}>
        <Card.Body className="d-flex flex-wrap gap-4">
          {t.poster && <img src={t.poster} alt="" width={220} referrerPolicy="no-referrer" className="rounded align-self-start" />}
          <div className="flex-grow-1" style={{ flexBasis: '20rem' }}>
            <h1 className="h2 mb-1" style={{ color: 'inherit' }}>{t.titel}</h1>
            {t.regie.length > 0 && <div className="opacity-75">{t.soort === 'serie' ? vertaalTaal('auto.gemaakt_door_801aea1f') : vertaalTaal('auto.geregisseerd_door_16e671fa')} {t.regie.join(', ')}</div>}
            <div className="my-2">
              {t.leeftijd && <Badge bg="dark" className="me-2">{t.leeftijd}</Badge>}
              {feiten}
            </div>
            <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
              <TitelCijfers titel={t} />
            </div>
            <div className="d-flex flex-wrap gap-2 mb-3">
              <Button variant={t.wensId ? "secondary" : "warning"} disabled={bezig} onClick={() => void wissel()}>{t.wensId ? vertaalTaal('auto.van_wensenlijst_halen_236d91c4') : vertaalTaal('auto.op_wensenlijst_14642e2e')}</Button>
              {t.trailer?.startsWith('https://') && <a className="btn btn-outline-secondary" style={t.achtergrond ? { color: '#fff' } : undefined} href={t.trailer} target="_blank" rel="noreferrer">{vertaalTaal('auto.trailer_98cc1480')}</a>}
            </div>
            {fout && <Alert variant="danger">{fout}</Alert>}
            <p className="mb-0">{t.omschrijving}</p>
          </div>
        </Card.Body>
      </Card>

      <h2 className="h5">{vertaalTaal('auto.beschikbaar_in_de_spots_b494069f')}</h2>
      {t.spots.length === 0 ? <Card body className="mb-3">{vertaalTaal('auto.nog_niet_beschikbaar_5a8be58c')}</Card> : (
        <ListGroup className="mb-3">
          {t.spots.map((s) => (
            <ListGroup.Item key={s.messageId} className="d-flex flex-wrap gap-3">
              <Link className="me-auto text-break" to={`/detail/${encodeURIComponent(s.messageId)}`}>{s.titel}</Link>
              <span className="small text-muted">{grootte(s.grootte)} · {new Date(s.datum).toLocaleDateString('nl-NL')}</span>
            </ListGroup.Item>
          ))}
        </ListGroup>
      )}

      {t.cast.length > 0 && (
        <>
          <h2 className="h5">{vertaalTaal('auto.cast_2a519c6e')}</h2>
          <div className="d-flex gap-3 overflow-auto pb-2">
            {t.cast.map((p, i) => (
              <div key={i} className="text-center flex-shrink-0" style={{ width: 120 }}>
                {p.foto
                  ? <img src={p.foto} alt="" width={100} height={100} loading="lazy" referrerPolicy="no-referrer" className="rounded-circle" style={{ objectFit: 'cover' }} />
                  : <span className="d-inline-block rounded-circle bg-secondary" style={{ width: 100, height: 100 }} />}
                <div className="small fw-bold">{p.id ? <Link to={`/persoon/${p.id}`}>{p.naam}</Link> : p.naam}</div>
                <div className="small text-muted">{p.rol}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default TitelPagina
