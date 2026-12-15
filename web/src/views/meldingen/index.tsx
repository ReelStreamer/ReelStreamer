// Alle meldingen: filteren, zoeken, gelezen maken en opruimen.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert, Badge, Button, Card, Form, ListGroup } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import { ApiFout } from '@/api/client'
import { ERNST, SOORTEN, useMeldingActies, useMeldingen } from '@/onderdelen/meldingen'
import { useRecenteSpots } from '@/onderdelen/recenteSpots'

const PER_PAGINA = 25

const RecenteSpots = () => {
  const { data, isPending, isError } = useRecenteSpots()
  if (isPending) return <p role="status">{vertaalTaal('auto.recente_spots_laden_0dba67f0')}</p>
  if (isError) return <Alert variant="danger">{vertaalTaal('auto.recente_spots_konden_niet_worden_geladen_912b35dc')}</Alert>
  if (!data?.spots.length) return <Card body>{vertaalTaal('auto.geen_recente_spots_c0b877b9')}</Card>
  return <ListGroup>{data.spots.map(spot => (
    <ListGroup.Item key={spot.messageId}>
      <Link to={`/detail/${encodeURIComponent(spot.messageId)}`}>{spot.titel}</Link>
      <div className="small text-muted">{[spot.tag, new Date(spot.datum).toLocaleString('nl-NL')].filter(Boolean).join(' · ')}</div>
    </ListGroup.Item>
  ))}</ListGroup>
}

const MeldingenPagina = () => {
  const [parameters] = useSearchParams()
  const toonSpots = parameters.get('tab') === 'spots'
  const [soort, setSoort] = useState('')
  const [gelezen, setGelezen] = useState('')
  const [zoek, setZoek] = useState('')
  const [pagina, setPagina] = useState(1)
  const [gekozen, setGekozen] = useState<number[]>([])
  const [fout, setFout] = useState('')
  const vraag = new URLSearchParams({ pagina: String(pagina), perPagina: String(PER_PAGINA) })
  if (soort) vraag.set('soort', soort)
  if (gelezen) vraag.set('gelezen', gelezen)
  if (zoek.trim()) vraag.set('zoek', zoek.trim())
  const q = useMeldingen(String(vraag))
  const acties = useMeldingActies()
  const meldingen = q.data?.meldingen ?? []
  const paginas = Math.max(1, Math.ceil((q.data?.totaal ?? 0) / PER_PAGINA))
  const filter = (zet: (v: string) => void) => (v: string) => { zet(v); setPagina(1); setGekozen([]) }
  const doe = (werk: Promise<void>) => { setFout(''); werk.then(() => setGekozen([])).catch((e: Error) => setFout(e.message)) }
  const nietBeschikbaar = q.error instanceof ApiFout && q.error.status === 404
  const navigatie = <nav aria-label={vertaalTaal('auto.meldingenoverzicht_4f05ede2')} className="nav nav-tabs mb-3">
    <Link className={`nav-link ${!toonSpots ? "active" : ''}`} aria-current={!toonSpots ? "page" : undefined} to="/meldingen">{vertaalTaal('auto.meldingen_41d1e4be')}</Link>
    <Link className={`nav-link ${toonSpots ? "active" : ''}`} aria-current={toonSpots ? "page" : undefined} to="/meldingen?tab=spots">{vertaalTaal('auto.recente_spots_459d9938')}</Link>
  </nav>

  if (toonSpots) return <div className="content-wrapper">
    <PageMeta title={vertaalTaal('auto.recente_spots_459d9938')} />
    <h1 className="subheader-title mb-3">{vertaalTaal('auto.recente_spots_459d9938')}</h1>
    {navigatie}
    <RecenteSpots />
  </div>

  return (
    <div className="content-wrapper">
      <PageMeta title={vertaalTaal('auto.meldingen_41d1e4be')} />
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h1 className="subheader-title mb-0 me-auto">{vertaalTaal('auto.meldingen_41d1e4be')}</h1>
        <Button size="sm" variant="outline-primary" disabled={!q.data?.ongelezen} onClick={() => doe(acties.allesGelezen())}>{vertaalTaal('auto.alles_gelezen_1af3f7ac')}</Button>
        <Button size="sm" variant="outline-danger" onClick={() => { if (window.confirm(vertaalTaal('auto.alle_gelezen_meldingen_wissen_e2279ff0'))) doe(acties.wisGelezen()) }}>{vertaalTaal('auto.gelezen_wissen_8c230fd4')}</Button>
      </div>
      {navigatie}
      <div className="d-flex flex-wrap gap-2 mb-3">
        <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.soort_05a1848e')} value={soort} onChange={(e) => filter(setSoort)(e.target.value)}>
          <option value="">{vertaalTaal('auto.alle_soorten_0d8bdbe1')}</option>
          {Object.entries(SOORTEN).map(([id, naam]) => <option key={id} value={id}>{naam}{q.data?.perSoort[id] ? vertaalTaal('auto.waarde1_03f1dec1', { waarde1: q.data.perSoort[id] }) : ''}</option>)}
        </Form.Select>
        <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.gelezen_of_ongelezen_cd69d70b')} value={gelezen} onChange={(e) => filter(setGelezen)(e.target.value)}>
          <option value="">{vertaalTaal('auto.gelezen_en_ongelezen_d8faac91')}</option><option value="false">{vertaalTaal('auto.ongelezen_e795c79c')}</option><option value="true">{vertaalTaal('auto.gelezen_b7f53edf')}</option>
        </Form.Select>
        <Form.Control size="sm" className="w-auto" type="search" placeholder={vertaalTaal('auto.zoeken_45b4b559')} aria-label={vertaalTaal('auto.zoeken_in_meldingen_fe9471e5')} value={zoek} onChange={(e) => filter(setZoek)(e.target.value)} />
        {gekozen.length > 0 && <>
          <Button size="sm" onClick={() => doe(acties.markeer(gekozen))}>{vertaalTaal('auto.gelezen_839a1d9f')}{gekozen.length})</Button>
          <Button size="sm" variant="outline-secondary" onClick={() => doe(acties.markeer(gekozen, false))}>{vertaalTaal('auto.ongelezen_e795c79c')}</Button>
        </>}
      </div>

      {fout && <Alert variant="danger">{fout}</Alert>}
      {nietBeschikbaar && <Alert variant="info">{vertaalTaal('auto.deze_server_kent_nog_geen_meldingen_358012b8')}</Alert>}
      {q.isError && !nietBeschikbaar && <Alert variant="danger">{q.error.message}</Alert>}
      {q.data && !meldingen.length && <Card body>{vertaalTaal('auto.geen_meldingen_87f4be0f')}</Card>}
      <ListGroup>
        {meldingen.map((m) => (
          <ListGroup.Item key={m.id} className="d-flex align-items-start gap-3">
            <Form.Check aria-label={vertaalTaal('auto.selecteer_titel_4a5ad7f1', { titel: m.titel })} checked={gekozen.includes(m.id)} onChange={(e) => setGekozen(e.target.checked ? [...gekozen, m.id] : gekozen.filter((id) => id !== m.id))} />
            {m.poster && <img src={m.poster} alt="" width={40} referrerPolicy="no-referrer" className="rounded" />}
            <div className="flex-grow-1 text-break">
              <div className={m.gelezen ? '' : "fw-bold"}>
                <Badge bg={ERNST[m.ernst] ?? 'secondary'} className="me-2">{SOORTEN[m.soort] ?? m.soort}</Badge>
                {m.link ? <Link to={m.link} onClick={() => { if (!m.gelezen) doe(acties.markeer([m.id])) }}>{m.titel}</Link> : m.titel}
              </div>
              <div>{m.tekst}</div>
              <div className="small text-muted">{new Date(m.tijd).toLocaleString('nl-NL')}</div>
            </div>
            <Button size="sm" variant="outline-secondary" aria-label={vertaalTaal('auto.titel_verwijderen_0d760d16', { titel: m.titel })} onClick={() => doe(acties.verwijder(m.id))}>✕</Button>
          </ListGroup.Item>
        ))}
      </ListGroup>
      {paginas > 1 && (
        <div className="d-flex justify-content-center align-items-center gap-2 my-3">
          <Button size="sm" variant="outline-secondary" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>{vertaalTaal('auto.vorige_3f9ac2f3')}</Button>
          <span className="small">{vertaalTaal('auto.pagina_6ea13ea7')} {pagina} {vertaalTaal('auto.van_9625faa2')} {paginas}</span>
          <Button size="sm" variant="outline-secondary" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>{vertaalTaal('auto.volgende_2c6c48c3')}</Button>
        </div>
      )}
    </div>
  )
}

export default MeldingenPagina
