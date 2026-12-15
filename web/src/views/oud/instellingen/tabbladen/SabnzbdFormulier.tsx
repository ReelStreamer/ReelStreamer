import { vertaalTaal } from '@/taal'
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
    onSuccess: waarden => { bijwerken(waarden); zetUrl(waarden.url); zetSleutel(''); zetWissen(false); zetMelding(vertaalTaal('auto.sabnzbd_instellingen_opgeslagen_7414a5c7')); zetFout(''); zetVeldfouten({}) },
    onError: error => { if (error instanceof ApiFout && error.fouten) zetVeldfouten(error.fouten); else zetFout(error instanceof Error ? error.message : 'SABnzbd-instellingen opslaan mislukt.') },
  })
  const testen = useMutation({ mutationFn: api.sabnzbdTest, onSuccess: resultaat => { zetMelding(resultaat.melding); zetFout('') }, onError: error => { zetFout(error instanceof Error ? error.message : 'SABnzbd-test mislukt.'); zetMelding('') } })
  const gewijzigd = aan !== bron.aan || url !== bron.url || Boolean(sleutel.trim()) || wissen
  return <Paneel titel="SABnzbd-verbinding"><form className={styles.formulier} onSubmit={event => { event.preventDefault(); opslaan.mutate() }}>
    <h3 className="visually-hidden">{vertaalTaal('auto.sabnzbd_verbinding_7af775fc')}</h3>
    <p>{vertaalTaal('auto.reelstreamer_stuurt_nzb_bestanden_rechtstreeks_naar__274f4284')}</p>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={aan} onChange={event => { zetAan(event.target.checked); zetMelding('') }} /></span> {vertaalTaal('auto.sabnzbd_gebruiken_4ba4181b')}</label>
    {!aan && <p className={styles.afgeleid}>{vertaalTaal('auto.uit_de_sabnzbd_knoppen_zijn_verborgen_en_er_wordt_ni_9dce55cc')}</p>}
    <label className="form-label" htmlFor="sabnzbd-url">{vertaalTaal('auto.sabnzbd_adres_33b5975f')}<Tip bij="sabnzbd-url" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="globe" /></span><input className="form-control" id="sabnzbd-url" type="url" inputMode="url" placeholder={vertaalTaal('auto.http_192_168_1_20_8080_fdd82fe5')} value={url} onChange={event => { zetUrl(event.target.value); zetMelding('') }} aria-invalid={Boolean(veldfouten.url)} /></div>
    {veldfouten.url && <p role="alert">{veldfouten.url}</p>}
    <label className="form-label" htmlFor="sabnzbd-sleutel">{vertaalTaal('auto.api_sleutel_fa8dd0ac')}<Tip bij="sabnzbd-sleutel" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="key" /></span><input className="form-control" id="sabnzbd-sleutel" type="password" autoComplete="new-password" value={sleutel} placeholder={bron.sleutelIngesteld && !wissen ? '******' : vertaalTaal('auto.voer_de_sabnzbd_api_sleutel_in_801a83a2')} onChange={event => { zetSleutel(event.target.value); zetWissen(false); zetMelding('') }} /></div>
    {bron.sleutelIngesteld && <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={wissen} onChange={event => { zetWissen(event.target.checked); zetSleutel(''); zetMelding('') }} /></span> {vertaalTaal('auto.api_sleutel_wissen_c145544d')}<Tip bij="sabnzbd-wissen" /></label>}
    {fout && <p role="alert">{fout}</p>}{melding && <p role="status">{melding}</p>}
    <div className={styles.acties}>
      <button className="btn btn-primary" type="submit" disabled={!gewijzigd || opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
      <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => testen.mutate()} disabled={gewijzigd || !bron.sleutelIngesteld || testen.isPending}>{testen.isPending ? vertaalTaal('auto.testen_090d7a84') : vertaalTaal('auto.verbinding_testen_6de30c02')}</button>
    </div>
    <p className={styles.afgeleid}>{bron.sleutelIngesteld ? vertaalTaal('auto.api_sleutel_is_ingesteld_269b0487') : vertaalTaal('auto.nog_geen_api_sleutel_ingesteld_7063ed98')}</p>
  </form></Paneel>
}
