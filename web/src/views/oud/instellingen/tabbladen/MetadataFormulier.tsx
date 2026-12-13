import Tip from '../Tip'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api, ApiFout } from '../../../../api/client'
import { type MetadataInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'
import { Teken } from './gedeeld'

export function MetadataFormulier({ bron, bijwerken }: { bron: MetadataInstellingen; bijwerken: (waarden: MetadataInstellingen) => void }) {
  const [aan, zetAan] = useState(bron.aan)
  const [taal, zetTaal] = useState(bron.taal)
  const [sleutel, zetSleutel] = useState('')
  const [wissen, zetWissen] = useState(false)
  const [melding, zetMelding] = useState('')
  const [fout, zetFout] = useState('')
  const [veldfouten, zetVeldfouten] = useState<Record<string, string>>({})
  const opslaan = useMutation({
    mutationFn: () => api.metadataInstellingenOpslaan({ aan, taal, ...(wissen ? { sleutel: '' } : sleutel ? { sleutel } : {}) }),
    onSuccess: () => {
      bijwerken({ aan, taal, sleutelIngesteld: wissen ? false : Boolean(sleutel) || bron.sleutelIngesteld })
      zetSleutel(''); zetWissen(false); zetMelding('Opgeslagen'); zetFout(''); zetVeldfouten({})
    },
    onError: error => { if (error instanceof ApiFout && error.fouten) zetVeldfouten(error.fouten); else zetFout(error instanceof Error ? error.message : 'Posters opslaan mislukt.') },
  })
  const testen = useMutation({ mutationFn: api.metadataTesten, onSuccess: r => { zetMelding(r.melding); zetFout('') }, onError: error => { zetFout(error instanceof Error ? error.message : 'TMDB-test mislukt.'); zetMelding('') } })
  return <Paneel titel="Posters en filminfo (TMDB)"><form className={styles.formulier} onSubmit={e => { e.preventDefault(); opslaan.mutate() }}>
    <h3 className="visually-hidden">Posters en filminfo (TMDB)</h3>
    <p>Gebruik je eigen TMDB API-sleutel. <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">TMDB API-instellingen</a></p>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={aan} onChange={e => zetAan(e.target.checked)} /></span> Posters en filminfo ophalen<Tip bij="metadata-aan" /></label>
    <label className="form-label" htmlFor="metadata-taal">Taal<Tip bij="metadata-taal" /></label>
    <select className="form-select" id="metadata-taal" value={taal} onChange={e => zetTaal(e.target.value)}><option value="nl-NL">Nederlands</option><option value="en-US">English</option><option value="de-DE">Deutsch</option><option value="fr-FR">Français</option></select>
    <label className="form-label" htmlFor="metadata-sleutel">TMDB API-sleutel<Tip bij="metadata-sleutel" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="key" /></span><input className="form-control" id="metadata-sleutel" type="password" autoComplete="new-password" value={sleutel} placeholder={bron.sleutelIngesteld && !wissen ? '******' : 'Voer je API-sleutel in'} onChange={e => { zetSleutel(e.target.value); zetWissen(false) }} /></div>
    {sleutel.trim() && <p>Een nieuwe sleutel wordt getest nadat je hem hebt opgeslagen.</p>}
    {veldfouten.sleutel && <p role="alert">{veldfouten.sleutel}</p>}
    {bron.sleutelIngesteld && <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => { zetSleutel(''); zetWissen(true); zetMelding('') }}>Sleutel wissen</button>}
    {veldfouten.taal && <p role="alert">{veldfouten.taal}</p>}
    {fout && <p role="alert">{fout}</p>}{melding && <p role="status">{melding}</p>}
    <button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
    <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => testen.mutate()} disabled={testen.isPending || !bron.sleutelIngesteld || Boolean(sleutel.trim()) || wissen}>{testen.isPending ? 'Testen…' : 'Testen'}</button>
  </form></Paneel>
}
