import Tip from '../Tip'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api, ApiFout } from '../../../../api/client'
import { type BibliotheekInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import ServerMapKiezer from '@/onderdelen/ServerMapKiezer'
import Paneel from '@/ui/Paneel'
import PaneelKolommen from '@/ui/PaneelKolommen'
import { Teken } from './gedeeld'

export function BibliotheekFormulier({ bron, bijwerken }: { bron: BibliotheekInstellingen; bijwerken: (waarden: BibliotheekInstellingen) => void }) {
  const [map, zetMap] = useState(bron.map ?? '')
  const [basisUrl, zetBasisUrl] = useState(bron.basisUrl ?? '')
  const [automatisch, zetAutomatisch] = useState(bron.automatisch ?? false)
  const [terugkijkDagen, zetTerugkijkDagen] = useState(String(bron.terugkijkDagen ?? 14))
  const [maxPerRonde, zetMaxPerRonde] = useState(String(bron.maxPerRonde ?? 10))
  const [fouten, zetFouten] = useState<Record<string, string>>({})
  const [melding, zetMelding] = useState('')
  const opslaan = useMutation({
    mutationFn: api.bibliotheekInstellingenOpslaan,
    onSuccess: (_data, waarden) => { bijwerken(waarden); zetMelding('Opgeslagen'); zetFouten({}) },
    onError: error => { if (error instanceof ApiFout && error.fouten) zetFouten(error.fouten); else zetFouten({ algemeen: error instanceof Error ? error.message : 'Bibliotheekinstellingen opslaan mislukt.' }) },
  })
  return <form noValidate onSubmit={e => { e.preventDefault(); zetMelding(''); opslaan.mutate({ map: map.trim() || null, basisUrl: basisUrl.trim() || null, automatisch, terugkijkDagen: Number(terugkijkDagen), maxPerRonde: Number(maxPerRonde) }) }}>
    <PaneelKolommen opslag="instellingen-panelen-bibliotheek" blokken={{
      "Streamingbibliotheek": <Paneel titel="Streamingbibliotheek"><div className={styles.formulier}>
    <h3 className="visually-hidden">Streamingbibliotheek</h3>
    <p>Voeg deze map in Jellyfin toe als bibliotheek (Films en Series apart). Het serveradres moet bereikbaar zijn vanaf Jellyfin; gebruik dus geen localhost als Jellyfin op een ander apparaat draait.</p>
    <label className="form-label" htmlFor="bibliotheek-map">Map op de server<Tip bij="bibliotheek-map" /></label>
    <ServerMapKiezer id="bibliotheek-map" value={map} onChange={zetMap} />
    {fouten.map && <p role="alert">{fouten.map}</p>}
    <label className="form-label" htmlFor="bibliotheek-url">Serveradres<Tip bij="bibliotheek-url" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="globe" /></span><input className="form-control" id="bibliotheek-url" type="url" placeholder="http://192.168.1.10:8100" value={basisUrl} onChange={e => zetBasisUrl(e.target.value)} aria-invalid={Boolean(fouten.basisUrl)} /></div>
    {fouten.basisUrl && <p role="alert">{fouten.basisUrl}</p>}
    </div></Paneel>,
      "Automatisch toevoegen": <Paneel titel="Automatisch toevoegen"><div className={styles.formulier}>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={automatisch} onChange={e => zetAutomatisch(e.target.checked)} aria-invalid={Boolean(fouten.automatisch)} /></span> Automatisch toevoegen<Tip bij="bibliotheek-automatisch" /></label>
    {fouten.automatisch && <p role="alert">{fouten.automatisch}</p>}
    {automatisch && <>
      <label className="form-label" htmlFor="bibliotheek-terugkijk">Terugkijkperiode (dagen)<Tip bij="bibliotheek-terugkijk" /></label>
      <div className="input-group"><input className="form-control" id="bibliotheek-terugkijk" type="number" min="1" max="365" step="1" value={terugkijkDagen} onChange={e => zetTerugkijkDagen(e.target.value)} aria-invalid={Boolean(fouten.terugkijkDagen)} /><span className="input-group-text">dagen</span></div>
      {fouten.terugkijkDagen && <p role="alert">{fouten.terugkijkDagen}</p>}
      <label className="form-label" htmlFor="bibliotheek-max-per-ronde">Maximaal per ronde<Tip bij="bibliotheek-max-per-ronde" /></label>
      <input className="form-control" id="bibliotheek-max-per-ronde" type="number" min="1" max="100" step="1" value={maxPerRonde} onChange={e => zetMaxPerRonde(e.target.value)} aria-invalid={Boolean(fouten.maxPerRonde)} />
      {fouten.maxPerRonde && <p role="alert">{fouten.maxPerRonde}</p>}
      <p>Na elke spot-ophaalronde zet de server nieuwe films en afleveringen van de laatste N dagen in de bibliotheek (beste versie volgens de releasekeuze van de beheerder, onder Persoonlijke instellingen). Automatisch toegevoegde items gaan er na N dagen weer uit; wat je zelf toevoegt blijft.</p>
    </>}
    {fouten.algemeen && <p role="alert">{fouten.algemeen}</p>}
    {melding && <p role="status">{melding}</p>}
    <button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
    </div></Paneel>,
    }} />

  </form>
}
