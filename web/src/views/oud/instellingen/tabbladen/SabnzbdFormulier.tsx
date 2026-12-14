import Tip from '../Tip'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api, ApiFout } from '../../../../api/client'
import { type SabnzbdInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'
import { Teken } from './gedeeld'

export function SabnzbdFormulier({ bron, bijwerken }: { bron: SabnzbdInstellingen; bijwerken: (waarden: SabnzbdInstellingen) => void }) {
  const [url, zetUrl] = useState(bron.url)
  const [sleutel, zetSleutel] = useState('')
  const [wissen, zetWissen] = useState(false)
  const [aan, zetAan] = useState(bron.aan)
  const [melding, zetMelding] = useState('')
  const [fout, zetFout] = useState('')
  const [veldfouten, zetVeldfouten] = useState<Record<string, string>>({})
  const opslaan = useMutation({
    mutationFn: () => api.sabnzbdInstellingenOpslaan({ url, aan, ...(sleutel.trim() ? { apiSleutel: sleutel.trim() } : {}), ...(wissen ? { sleutelWissen: true } : {}) }),
    onSuccess: waarden => { bijwerken(waarden); zetUrl(waarden.url); zetSleutel(''); zetWissen(false); zetMelding('SABnzbd-instellingen opgeslagen.'); zetFout(''); zetVeldfouten({}) },
    onError: error => { if (error instanceof ApiFout && error.fouten) zetVeldfouten(error.fouten); else zetFout(error instanceof Error ? error.message : 'SABnzbd-instellingen opslaan mislukt.') },
  })
  const testen = useMutation({ mutationFn: api.sabnzbdTest, onSuccess: resultaat => { zetMelding(resultaat.melding); zetFout('') }, onError: error => { zetFout(error instanceof Error ? error.message : 'SABnzbd-test mislukt.'); zetMelding('') } })
  const gewijzigd = aan !== bron.aan || url !== bron.url || Boolean(sleutel.trim()) || wissen
  return <Paneel titel="SABnzbd-verbinding"><form className={styles.formulier} onSubmit={event => { event.preventDefault(); opslaan.mutate() }}>
    <h3 className="visually-hidden">SABnzbd-verbinding</h3>
    <p>ReelStreamer stuurt NZB-bestanden rechtstreeks naar de SABnzbd-wachtrij. De API-sleutel wordt alleen op de server opgeslagen.</p>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={aan} onChange={event => { zetAan(event.target.checked); zetMelding('') }} /></span> SABnzbd gebruiken</label>
    {!aan && <p className={styles.afgeleid}>Uit: de SABnzbd-knoppen zijn verborgen en er wordt niets verstuurd. Adres en sleutel blijven bewaard.</p>}
    <label className="form-label" htmlFor="sabnzbd-url">SABnzbd-adres<Tip bij="sabnzbd-url" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="globe" /></span><input className="form-control" id="sabnzbd-url" type="url" inputMode="url" placeholder="http://192.168.1.20:8080" value={url} onChange={event => { zetUrl(event.target.value); zetMelding('') }} aria-invalid={Boolean(veldfouten.url)} /></div>
    {veldfouten.url && <p role="alert">{veldfouten.url}</p>}
    <label className="form-label" htmlFor="sabnzbd-sleutel">API-sleutel<Tip bij="sabnzbd-sleutel" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="key" /></span><input className="form-control" id="sabnzbd-sleutel" type="password" autoComplete="new-password" value={sleutel} placeholder={bron.sleutelIngesteld && !wissen ? '******' : 'Voer de SABnzbd API-sleutel in'} onChange={event => { zetSleutel(event.target.value); zetWissen(false); zetMelding('') }} /></div>
    {bron.sleutelIngesteld && <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={wissen} onChange={event => { zetWissen(event.target.checked); zetSleutel(''); zetMelding('') }} /></span> API-sleutel wissen<Tip bij="sabnzbd-wissen" /></label>}
    {fout && <p role="alert">{fout}</p>}{melding && <p role="status">{melding}</p>}
    <div className={styles.acties}>
      <button className="btn btn-primary" type="submit" disabled={!gewijzigd || opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
      <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => testen.mutate()} disabled={gewijzigd || !bron.sleutelIngesteld || testen.isPending}>{testen.isPending ? 'Testen…' : 'Verbinding testen'}</button>
    </div>
    <p className={styles.afgeleid}>{bron.sleutelIngesteld ? 'API-sleutel is ingesteld.' : 'Nog geen API-sleutel ingesteld.'}</p>
  </form></Paneel>
}
