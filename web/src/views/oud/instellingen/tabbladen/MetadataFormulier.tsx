import { vertaalTaal } from '@/taal'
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
      zetSleutel(''); zetWissen(false); zetMelding(vertaalTaal('auto.opgeslagen_b79010e2')); zetFout(''); zetVeldfouten({})
    },
    onError: error => { if (error instanceof ApiFout && error.fouten) zetVeldfouten(error.fouten); else zetFout(error instanceof Error ? error.message : 'Posters opslaan mislukt.') },
  })
  const testen = useMutation({ mutationFn: api.metadataTesten, onSuccess: r => { zetMelding(r.melding); zetFout('') }, onError: error => { zetFout(error instanceof Error ? error.message : 'TMDB-test mislukt.'); zetMelding('') } })
  return <Paneel titel="Posters en filminfo (TMDB)"><form className={styles.formulier} onSubmit={e => { e.preventDefault(); opslaan.mutate() }}>
    <h3 className="visually-hidden">{vertaalTaal('auto.posters_en_filminfo_tmdb_4744a152')}</h3>
    <p>{vertaalTaal('auto.gebruik_je_eigen_tmdb_api_sleutel_3eee07ed')} <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">{vertaalTaal('auto.tmdb_api_instellingen_5b36899d')}</a></p>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={aan} onChange={e => zetAan(e.target.checked)} /></span> {vertaalTaal('auto.posters_en_filminfo_ophalen_cee869c9')}<Tip bij="metadata-aan" /></label>
    <label className="form-label" htmlFor="metadata-taal">{vertaalTaal('auto.taal_71cca36b')}<Tip bij="metadata-taal" /></label>
    <select className="form-select" id="metadata-taal" value={taal} onChange={e => zetTaal(e.target.value)}><option value="nl-NL">{vertaalTaal('auto.nederlands_dc188393')}</option><option value="en-US">{vertaalTaal('auto.english_1b9ae0bb')}</option><option value="de-DE">{vertaalTaal('auto.deutsch_f41f19e3')}</option><option value="fr-FR">{vertaalTaal('auto.francais_f8f1b0d6')}</option></select>
    <label className="form-label" htmlFor="metadata-sleutel">{vertaalTaal('auto.tmdb_api_sleutel_2580aebf')}<Tip bij="metadata-sleutel" /></label>
    <div className="input-group"><span className="input-group-text"><Teken naam="key" /></span><input className="form-control" id="metadata-sleutel" type="password" autoComplete="new-password" value={sleutel} placeholder={bron.sleutelIngesteld && !wissen ? '******' : vertaalTaal('auto.voer_je_api_sleutel_in_20c1fd28')} onChange={e => { zetSleutel(e.target.value); zetWissen(false) }} /></div>
    {sleutel.trim() && <p>{vertaalTaal('auto.een_nieuwe_sleutel_wordt_getest_nadat_je_hem_hebt_op_394fb161')}</p>}
    {veldfouten.sleutel && <p role="alert">{veldfouten.sleutel}</p>}
    {bron.sleutelIngesteld && <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => { zetSleutel(''); zetWissen(true); zetMelding('') }}>{vertaalTaal('auto.sleutel_wissen_94b70246')}</button>}
    {veldfouten.taal && <p role="alert">{veldfouten.taal}</p>}
    {fout && <p role="alert">{fout}</p>}{melding && <p role="status">{melding}</p>}
    <button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
    <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => testen.mutate()} disabled={testen.isPending || !bron.sleutelIngesteld || Boolean(sleutel.trim()) || wissen}>{testen.isPending ? vertaalTaal('auto.testen_090d7a84') : vertaalTaal('auto.testen_0c241dca')}</button>
  </form></Paneel>
}
