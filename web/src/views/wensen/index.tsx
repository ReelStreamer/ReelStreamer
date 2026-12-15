// De wensenlijst: wat er nog niet is en waarvoor je een melding wilt.
import { vertaalTaal } from '@/taal'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, Form, ListGroup } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import { ApiFout, haal } from '@/api/client'
import Treffers, { WENSEN, wensToevoegen } from './Treffers'

type Wens = { id: number; titel: string; jaar: number | null; soort: 'film' | 'serie'; tmdbId: number | null; poster: string | null; minResolutie: number | null; status: 'gezocht' | 'gevonden'; spot: string | null; toegevoegd: string }
type Automatisch = { aan: boolean; minimumResolutie: number | null }
type Upgrade = { taakId: string; fase: string; procent: number; vorigeSpot: string | null; nieuweSpot: string | null; melding: string | null }

const WensenPagina = () => {
  const cache = useQueryClient()
  const [tekst, setTekst] = useState('')
  const [gezocht, setGezocht] = useState('')
  const [soort, setSoort] = useState('')
  const [fout, setFout] = useState('')
  const [upgradeTaken, zetUpgradeTaken] = useState<Record<number, string>>({})
  const [upgradeResolutie, zetUpgradeResolutie] = useState<Record<number, number>>({})
  const q = useQuery({ queryKey: ['wensen'], queryFn: () => haal<Wens[]>(`${WENSEN}/wensen`), retry: false })
  const automatisch = useQuery({ queryKey: ['wensen-automatisch'], queryFn: () => haal<Automatisch>(`${WENSEN}/automatisch`), retry: false, enabled: !q.isError })
  const ververs = () => Promise.all([cache.invalidateQueries({ queryKey: ['wensen'] }), cache.invalidateQueries({ queryKey: ['wens-zoeken'] })])
  const doe = (werk: Promise<unknown>) => { setFout(''); werk.then(ververs).catch((e: Error) => setFout(e.message)) }
  const zoek = (e: FormEvent) => { e.preventDefault(); setGezocht(tekst.trim()) }
  const ontbreekt = q.error instanceof ApiFout && (q.error.status === 404 || q.error.status === 503)
  const upgradeStatussen = useQueries({ queries: Object.values(upgradeTaken).map(taakId => ({ queryKey: ['wens-upgrade', taakId], queryFn: () => haal<Upgrade>(`${WENSEN}/upgrades/${encodeURIComponent(taakId)}`), refetchInterval: (query: { state: { data?: Upgrade } }) => query.state.data && ['klaar', 'fout'].includes(query.state.data.fase) ? false : 3000 })) })
  useEffect(() => {
    const afgerond = upgradeStatussen.filter(s => s.data && ['klaar', 'fout'].includes(s.data.fase))
    if (afgerond.length) {
      if (afgerond.some(s => s.data?.fase === 'klaar')) void cache.invalidateQueries({ queryKey: ['wensen'] })
      const mislukt = afgerond.find(s => s.data?.fase === 'fout')?.data?.melding
      if (mislukt) setFout(mislukt)
      zetUpgradeTaken(huidig => { const over = { ...huidig }; for (const [id, taak] of Object.entries(huidig)) if (afgerond.some(s => s.data?.taakId === taak)) delete over[Number(id)]; return over })
    }
  }, [upgradeStatussen, cache])

  return (
    <div className="content-wrapper">
      <PageMeta title={vertaalTaal('auto.wensenlijst_748743e7')} />
      <h1 className="subheader-title">{vertaalTaal('auto.wensenlijst_748743e7')}</h1>
      {ontbreekt ? (
        <Alert variant="info">{vertaalTaal('auto.de_plugin_wensenlijst_is_niet_geinstalleerd_of_draai_edee57bc')} <Link to="/plugins">{vertaalTaal('auto.naar_plugins_a8509ba7')}</Link></Alert>
      ) : (
        <>
          <Form className="d-flex flex-wrap gap-2 mb-3" onSubmit={zoek}>
            <Form.Control className="flex-grow-1 w-auto" type="search" placeholder={vertaalTaal('auto.film_of_serie_die_je_wilt_f9f799c1')} aria-label={vertaalTaal('auto.titel_09ea0d77')} value={tekst} onChange={(e) => setTekst(e.target.value)} />
            <Form.Select className="w-auto" aria-label={vertaalTaal('auto.soort_05a1848e')} value={soort} onChange={(e) => setSoort(e.target.value)}>
              <option value="">{vertaalTaal('auto.films_en_series_db607edc')}</option><option value="film">{vertaalTaal('auto.films_f730bc18')}</option><option value="serie">{vertaalTaal('auto.series_098b99d0')}</option>
            </Form.Select>
            <Button type="submit" disabled={tekst.trim().length < 2}>{vertaalTaal('auto.zoeken_23d150c5')}</Button>
            {/* zonder TMDB-sleutel kan de titel ook zo op de lijst */}
            <Button variant="outline-primary" disabled={tekst.trim().length < 2} onClick={() => doe(wensToevoegen({ titel: tekst.trim(), soort: soort || 'film' }))}>{vertaalTaal('auto.zo_toevoegen_050562c2')}</Button>
          </Form>
          {fout && <Alert variant="danger">{fout}</Alert>}
          {automatisch.data && <Card className="mb-3"><Card.Body>
            <Card.Title>{vertaalTaal('auto.automatisch_downloaden_2bfa8f4e')}</Card.Title>
            <Form onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const data = new FormData(f); const body = { aan: data.get('aan') === 'on', minimumResolutie: data.get('resolutie') ? Number(data.get('resolutie')) : null }; void haal<Automatisch>(`${WENSEN}/automatisch`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(() => { void cache.invalidateQueries({ queryKey: ['wensen-automatisch'] }); setFout('') }).catch((x: Error) => setFout(x.message)) }}>
              <Form.Check name="aan" type="switch" label={vertaalTaal('auto.zet_passende_treffers_automatisch_in_mijn_downloadwa_333e37cb')} defaultChecked={automatisch.data.aan} />
              <Form.Group className="mt-2" style={{ maxWidth: 260 }}><Form.Label>{vertaalTaal('auto.minimumresolutie_optioneel_31625983')}</Form.Label><Form.Select name="resolutie" defaultValue={automatisch.data.minimumResolutie ?? ''}><option value="">{vertaalTaal('auto.geen_minimum_f9596ffe')}</option><option value="720">{vertaalTaal('auto.720p_cac449cc')}</option><option value="1080">{vertaalTaal('auto.1080p_9f8b1974')}</option><option value="2160">{vertaalTaal('auto.2160p_d4f45d7e')}</option></Form.Select></Form.Group>
              <Button className="mt-3" type="submit" size="sm">{vertaalTaal('auto.voorkeur_opslaan_ad943af0')}</Button>
            </Form>
          </Card.Body></Card>}
          {gezocht && <div className="mb-4"><Treffers tekst={gezocht} soort={soort} /></div>}

          <h2 className="h5">{vertaalTaal('auto.op_je_lijst_0bcf81d7')}</h2>
          {q.isError && <Alert variant="danger">{q.error.message}</Alert>}
          {q.data && !q.data.length && <Card body>{vertaalTaal('auto.je_wensenlijst_is_nog_leeg_0bf6672f')}</Card>}
          <ListGroup>
            {(q.data ?? []).map((w) => (
              <ListGroup.Item key={w.id} className="d-flex flex-wrap align-items-center gap-3">
                {w.poster ? <img src={w.poster} alt="" width={40} referrerPolicy="no-referrer" className="rounded" /> : <span style={{ width: 40 }} />}
                <div className="flex-grow-1">
                  <div className="fw-bold">{w.titel}{w.jaar ? vertaalTaal('auto.jaar_e3b21598', { jaar: w.jaar }) : ''} <Badge bg="secondary">{w.soort === 'serie' ? vertaalTaal('auto.serie_a7216083') : vertaalTaal('auto.film_331842fb')}</Badge></div>
                  <div className="small text-muted">{vertaalTaal('auto.toegevoegd_8c1df7fc')} {new Date(w.toegevoegd).toLocaleDateString('nl-NL')}</div>
                </div>
                {w.status === 'gevonden' && w.spot ? <><Link className="btn btn-sm btn-success" to={`/detail/${encodeURIComponent(w.spot)}`}>{vertaalTaal('auto.gevonden_393132a7')}</Link><Form.Select aria-label={vertaalTaal('auto.minimumresolutie_voor_upgrade_van_titel_b5bbfffc', { titel: w.titel })} size="sm" className="w-auto" value={upgradeResolutie[w.id] ?? 1080} onChange={e => zetUpgradeResolutie(v => ({ ...v, [w.id]: Number(e.target.value) }))}><option value={720}>{vertaalTaal('auto.720p_cac449cc')}</option><option value={1080}>{vertaalTaal('auto.1080p_9f8b1974')}</option><option value={2160}>{vertaalTaal('auto.2160p_d4f45d7e')}</option></Form.Select><Button size="sm" variant="outline-primary" disabled={Boolean(upgradeTaken[w.id])} onClick={() => { setFout(''); void haal<Upgrade>(`${WENSEN}/wensen/${w.id}/upgrade`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ minimumResolutie: upgradeResolutie[w.id] ?? 1080 }) }).then(t => zetUpgradeTaken(v => ({ ...v, [w.id]: t.taakId }))).catch((e: Error) => setFout(e.message)) }}>{vertaalTaal('auto.hogere_versie_zoeken_b1ea0bc9')}</Button>{upgradeTaken[w.id] && <span className="small text-muted">{upgradeStatussen.find(s => s.data?.taakId === upgradeTaken[w.id])?.data ? vertaalTaal('auto.fase_procent_aa135e59', { fase: upgradeStatussen.find(s => s.data?.taakId === upgradeTaken[w.id])?.data?.fase, procent: upgradeStatussen.find(s => s.data?.taakId === upgradeTaken[w.id])?.data?.procent }) : vertaalTaal('auto.upgrade_gestart_b27af1b7')}</span>}</> : <Badge bg={w.status === 'gevonden' ? "success" : "warning"} text={w.status === 'gevonden' ? undefined : "dark"}>{w.status}</Badge>}
                <Button size="sm" variant="outline-danger" onClick={() => { if (window.confirm(vertaalTaal('auto.titel_van_de_wensenlijst_halen_19694495', { titel: w.titel }))) doe(haal<void>(`${WENSEN}/wensen/${w.id}`, { method: 'DELETE' })) }}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button>
              </ListGroup.Item>
            ))}
          </ListGroup>
        </>
      )}
    </div>
  )
}

export default WensenPagina
