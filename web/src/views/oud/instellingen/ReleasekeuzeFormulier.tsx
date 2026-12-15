// Releasekeuze: welke versie van een film jij het liefst krijgt. Geldt per gebruiker.
import { vertaalTaal } from '@/taal'
import { useState, type FormEvent } from 'react'
import { api, ApiFout } from '../../../api/client'
import type { ReleaseVoorkeur } from '../../../api/typen'
import ComponentCard from '@/components/ComponentCard'
import Tip from './Tip'
import styles from './Instellingen.module.css'

export function ReleasekeuzeFormulier({ bron, bijwerken }: { bron: ReleaseVoorkeur; bijwerken: (waarden: ReleaseVoorkeur) => void }) {
  const [waarden, zetWaarden] = useState(bron)
  const [bezig, zetBezig] = useState(false)
  const [melding, zetMelding] = useState('')
  const [fout, zetFout] = useState('')
  const [veldfouten, zetVeldfouten] = useState<Record<string, string>>({})
  const gewijzigd = JSON.stringify(waarden) !== JSON.stringify(bron)
  async function opslaan(event: FormEvent) {
    event.preventDefault()
    if (!gewijzigd || bezig) return
    zetBezig(true)
    zetMelding('')
    zetFout('')
    zetVeldfouten({})
    try {
      await api.releaseVoorkeurOpslaan(waarden)
      bijwerken(waarden)
      zetMelding(vertaalTaal('auto.opgeslagen_b79010e2'))
    } catch (e) {
      if (e instanceof ApiFout && e.fouten) zetVeldfouten(e.fouten)
      else zetFout(e instanceof Error ? e.message : 'Opslaan is mislukt.')
    } finally { zetBezig(false) }
  }
  function wijzig<K extends keyof ReleaseVoorkeur>(veld: K, waarde: ReleaseVoorkeur[K]) {
    zetWaarden(v => ({ ...v, [veld]: waarde }))
    zetVeldfouten(v => ({ ...v, [veld]: '' }))
    zetMelding('')
    zetFout('')
  }
  return <form noValidate onSubmit={opslaan}>
    <ComponentCard title={<h2>{vertaalTaal('auto.releasekeuze_b46b04bc')}</h2>} toolbox zonderSluiten><div className="panel-content"><fieldset disabled={bezig} className={styles.velden}>
      <legend className="visually-hidden">{vertaalTaal('auto.releasekeuze_b46b04bc')}</legend>
      <div className={styles.veld}>
        <label className="form-label" htmlFor="release-resolutie">{vertaalTaal('auto.maximale_resolutie_d7e9798b')}<Tip bij="release-resolutie" /></label>
        <select className="form-select" id="release-resolutie" value={waarden.maxResolutie} aria-invalid={Boolean(veldfouten.maxResolutie)} onChange={e => wijzig('maxResolutie', Number(e.target.value) as ReleaseVoorkeur['maxResolutie'])}>
          {[480, 576, 720, 1080, 2160].map(n => <option key={n} value={n}>{n}{vertaalTaal('auto.p_f50c43ef')}</option>)}
        </select>
        {veldfouten.maxResolutie && <span className={styles.fout}>{veldfouten.maxResolutie}</span>}
      </div>
      <div className={styles.veld}>
        <label className="form-label" htmlFor="release-codec">{vertaalTaal('auto.codec_858af655')}<Tip bij="release-codec" /></label>
        <select className="form-select" id="release-codec" value={waarden.codec ?? 'geen'} aria-invalid={Boolean(veldfouten.codec)} onChange={e => wijzig('codec', e.target.value === 'geen' ? null : e.target.value as Exclude<ReleaseVoorkeur['codec'], null>)}>
          <option value="geen">{vertaalTaal('auto.geen_voorkeur_1d1a9a53')}</option><option value="H.264">{vertaalTaal('auto.h_264_4163b549')}</option><option value="H.265">{vertaalTaal('auto.h_265_4063b3b6')}</option><option value="AV1">{vertaalTaal('auto.av1_d6a1718d')}</option>
        </select>
        {veldfouten.codec && <span className={styles.fout}>{veldfouten.codec}</span>}
      </div>
      <div className={styles.veld}>
        <label className="form-label" htmlFor="release-grootte">{vertaalTaal('auto.maximale_grootte_gb_5fe4ee79')}<Tip bij="release-grootte" /></label>
        <div className="input-group"><input className="form-control" id="release-grootte" type="number" min="1" max="1000" step="1" value={waarden.maxGrootteGb ?? ''} aria-invalid={Boolean(veldfouten.maxGrootteGb)} onChange={e => wijzig('maxGrootteGb', e.target.value === '' ? null : Number(e.target.value))} /><span className="input-group-text">{vertaalTaal('auto.gb_5cd0efec')}</span></div>
        <small>{vertaalTaal('auto.leeg_geen_grens_7e83b253')}</small>
        {veldfouten.maxGrootteGb && <span className={styles.fout}>{veldfouten.maxGrootteGb}</span>}
      </div>
      <div className={styles.acties}><button className="btn btn-primary" type="submit" disabled={!gewijzigd || bezig}>{bezig ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button></div>
    </fieldset></div></ComponentCard>
    {melding && <p role="status">{melding}</p>}
    {fout && <p role="alert" className={styles.fout}>{fout}</p>}
  </form>
}
