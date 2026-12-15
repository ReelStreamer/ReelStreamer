// TMDB-treffers met de knop "Op wensenlijst"; ook onder de zoekresultaten van de spots.
import { vertaalTaal } from '@/taal'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, ListGroup } from 'react-bootstrap'
import { ApiFout, haal } from '@/api/client'
import TrefferKaart from './TrefferKaart'

export const WENSEN = '/api/plugin/wensenlijst'
export type Treffer = { tmdbId: number; soort: 'film' | 'serie'; titel: string; jaar: number | null; poster: string | null; omschrijving: string; releaseDatum: string | null; wensId: number | null; spot: string | null }

export const wensToevoegen = (wens: { titel: string; soort: string; jaar?: number | null; tmdbId?: number; poster?: string | null }) =>
  haal<unknown>(`${WENSEN}/wensen`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(wens) })

// stil: onder de spots alleen iets tonen als er treffers zijn; leeg: er zijn geen spots, dan altijd uitleg of een knop.
const Treffers = ({ tekst, soort = '', stil, leeg, kaarten }: { tekst: string; soort?: string; stil?: boolean; leeg?: boolean; kaarten?: boolean }) => {
  const [gezet, setGezet] = useState('')
  const cache = useQueryClient()
  const [fout, setFout] = useState('')
  const [bezig, setBezig] = useState(0)
  const q = useQuery({
    queryKey: ['wens-zoeken', tekst, soort],
    queryFn: () => haal<{ treffers: Treffer[] }>(`${WENSEN}/zoeken?${new URLSearchParams({ tekst, soort })}`),
    enabled: tekst.trim().length > 1, retry: false,
  })
  const voegToe = async (t: Treffer) => {
    setBezig(t.tmdbId)
    setFout('')
    try {
      await wensToevoegen({ titel: t.titel, soort: t.soort, jaar: t.jaar, tmdbId: t.tmdbId, poster: t.poster })
      await Promise.all([cache.invalidateQueries({ queryKey: ['wensen'] }), q.refetch()])
    } catch (e) {
      setFout((e as Error).message)
    } finally {
      setBezig(0)
    }
  }
  const treffers = q.data?.treffers ?? []
  const zoZetten = async () => {
    setFout('')
    try {
      await wensToevoegen({ titel: tekst, soort: soort || 'film' })
      setGezet(tekst)
      await cache.invalidateQueries({ queryKey: ['wensen'] })
    } catch (e) {
      setFout((e as Error).message)
    }
  }
  const geenPlugin = q.error instanceof ApiFout && (q.error.status === 404 || q.error.status === 503)
  if (stil && !treffers.length) {
    if (!leeg || q.isLoading) return null
    return (
      <Card body className="mt-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="me-auto">
            <strong>{vertaalTaal('auto.staat_0d442f20')}{tekst}{vertaalTaal('auto.er_nog_niet_91ccc2ea')}</strong>{' '}
            {geenPlugin ? <>{vertaalTaal('auto.met_de_plugin_wensenlijst_krijg_je_een_melding_zodra_b9b3abf2')} <Link to="/plugins">{vertaalTaal('auto.naar_plugins_a8509ba7')}</Link></>
              : q.isError ? q.error.message : vertaalTaal('auto.zet_hem_op_je_wensenlijst_dan_krijg_je_een_melding_18b929ad')}
          </span>
          {!geenPlugin && <Button size="sm" disabled={gezet === tekst} onClick={() => void zoZetten()}>{gezet === tekst ? vertaalTaal('auto.staat_op_de_lijst_f2daa016') : vertaalTaal('auto.op_wensenlijst_14642e2e')}</Button>}
        </div>
        {fout && <div className="text-danger small mt-1">{fout}</div>}
      </Card>
    )
  }
  if (q.isLoading) return <p role="status">{vertaalTaal('auto.zoeken_bij_tmdb_ff0e6b39')}</p>
  if (q.isError) return <Alert variant="warning">{q.error instanceof ApiFout && (q.error.status === 404 || q.error.status === 503) ? vertaalTaal('auto.de_plugin_wensenlijst_is_niet_geinstalleerd_affe7d9a') : q.error.message}</Alert>
  if (q.data && !treffers.length) return <Card body>{vertaalTaal('auto.niets_gevonden_bij_tmdb_34e5a510')}</Card>
  return (
    <>
      {stil && <h2 className="h5 mt-4">{vertaalTaal('auto.niet_gevonden_wat_je_zocht_3e3dc887')}</h2>}
      {fout && <Alert variant="danger">{fout}</Alert>}
      {kaarten ? (
        <div className="spotwand" style={{ '--hoogte': '22rem' } as CSSProperties}>
          {treffers.map((t) => <TrefferKaart key={`${t.soort}-${t.tmdbId}`} treffer={t} bezig={bezig === t.tmdbId} voegToe={() => void voegToe(t)} />)}
        </div>
      ) : <ListGroup>
        {treffers.map((t) => (
          <ListGroup.Item key={`${t.soort}-${t.tmdbId}`} className="d-flex align-items-start gap-3">
            <Link to={`/titel/${t.soort}/${t.tmdbId}`} aria-label={t.titel}>
              {t.poster ? <img src={t.poster} alt="" width={60} loading="lazy" referrerPolicy="no-referrer" className="rounded" /> : <span className="d-inline-block" style={{ width: 60 }} />}
            </Link>
            <div className="flex-grow-1">
              <div className="fw-bold"><Link to={`/titel/${t.soort}/${t.tmdbId}`}>{t.titel}{t.jaar ? vertaalTaal('auto.jaar_e3b21598', { jaar: t.jaar }) : ''}</Link> <Badge bg="secondary">{t.soort === 'serie' ? vertaalTaal('auto.serie_a7216083') : vertaalTaal('auto.film_331842fb')}</Badge></div>
              <div className="small">{t.omschrijving}</div>
              {t.releaseDatum && <div className="small text-muted">{vertaalTaal('auto.verschijnt_12048451')} {new Date(t.releaseDatum).toLocaleDateString('nl-NL')}</div>}
              {t.spot && <Link className="small" to={`/detail/${encodeURIComponent(t.spot)}`}>{vertaalTaal('auto.staat_al_in_de_spots_2c98148e')}</Link>}
            </div>
            <Button size="sm" className="text-nowrap" variant={t.wensId ? "outline-secondary" : "primary"} disabled={Boolean(t.wensId) || bezig === t.tmdbId} onClick={() => void voegToe(t)}>
              {t.wensId ? vertaalTaal('auto.staat_op_de_lijst_f2daa016') : vertaalTaal('auto.op_wensenlijst_14642e2e')}
            </Button>
          </ListGroup.Item>
        ))}
      </ListGroup>}
    </>
  )
}

export default Treffers
