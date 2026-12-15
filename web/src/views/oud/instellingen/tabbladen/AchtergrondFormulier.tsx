import { vertaalTaal } from '@/taal'
import Tip from '../Tip'
import { useState, type FormEvent } from 'react'
import { api } from '../../../../api/client'
import { type AchtergrondInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'

const periodes = [
  { dagen: 7, label: '1 week' }, { dagen: 30, label: '1 maand' }, { dagen: 90, label: '3 maanden' },
  { dagen: 180, label: '6 maanden' }, { dagen: 365, label: '1 jaar' }, { dagen: 730, label: '2 jaar' }, { dagen: 1825, label: '5 jaar' },
]

export function AchtergrondFormulier({ bron, bijwerken }: { bron: AchtergrondInstellingen; bijwerken: (waarden: AchtergrondInstellingen) => void }) {
  const [waarden, zetWaarden] = useState(bron)
  const [bezig, zetBezig] = useState(false)
  const [melding, zetMelding] = useState('')
  const [fout, zetFout] = useState('')
  const gewijzigd = JSON.stringify(waarden) !== JSON.stringify(bron)
  const periodeWaarde = waarden.periodeDagen === null ? 'alles' : String(waarden.periodeDagen)
  const afwijkendePeriode = waarden.periodeDagen !== null && !periodes.some(p => p.dagen === waarden.periodeDagen)

  function wijzig<K extends keyof AchtergrondInstellingen>(naam: K, waarde: AchtergrondInstellingen[K]) {
    zetWaarden(huidig => ({ ...huidig, [naam]: waarde }))
    zetMelding('')
    zetFout('')
  }

  async function opslaan(event: FormEvent) {
    event.preventDefault()
    if (!gewijzigd || bezig) return
    if (!Number.isInteger(waarden.syncMinuten) || waarden.syncMinuten < 0 || waarden.syncMinuten > 1440) {
      zetFout(vertaalTaal('auto.vul_een_geheel_getal_van_0_tot_en_met_1440_in_f1229eb8'))
      return
    }
    zetBezig(true)
    zetMelding('')
    zetFout('')
    try {
      const opgeslagen = await api.achtergrondInstellingenOpslaan(waarden)
      zetWaarden(opgeslagen)
      bijwerken(opgeslagen)
      zetMelding(vertaalTaal('auto.opgeslagen_b79010e2'))
    } catch (e) {
      zetFout(e instanceof Error ? e.message : 'Opslaan is mislukt.')
    } finally { zetBezig(false) }
  }

  return <form noValidate onSubmit={opslaan}>
    <Paneel titel="Achtergrond"><fieldset disabled={bezig} className={styles.velden}>
      <legend className="visually-hidden">{vertaalTaal('auto.achtergrond_06747c0a')}</legend>
      <div className={styles.veld}>
        <label className="form-label" htmlFor="achtergrond-periode">{vertaalTaal('auto.periode_ff7c3253')}<Tip bij="achtergrond-periode" /></label>
        <select className="form-select" id="achtergrond-periode" value={periodeWaarde} onChange={e => wijzig('periodeDagen', e.target.value === 'alles' ? null : Number(e.target.value))}>
          {afwijkendePeriode && <option value={periodeWaarde}>{waarden.periodeDagen} {vertaalTaal('auto.dagen_06c5e7d4')}</option>}
          {periodes.map(p => <option key={p.dagen} value={p.dagen}>{p.label}</option>)}
          <option value="alles">{vertaalTaal('auto.alles_50550ea0')}</option>
        </select>
        <small>{vertaalTaal('auto.geldt_voor_de_eerste_synchronisatie_een_langere_peri_143a34c3')}</small>
      </div>
      {([
        ['afbeeldingen', 'Afbeeldingen'], ['beschrijvingen', 'Beschrijvingen'], ['reacties', 'Reacties'],
      ] as const).map(([naam, label]) => <div className={styles.veld} key={naam}>
        <label className="form-label" htmlFor={`achtergrond-${naam}`}>{label}<Tip bij={`achtergrond-${naam}`} /></label>
        <span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" id={`achtergrond-${naam}`} type="checkbox" checked={waarden[naam]} onChange={e => wijzig(naam, e.target.checked)} /></span>
        <small>{vertaalTaal('auto.vooraf_laden_kost_schijfruimte_en_verbindingen_f210d382')}</small>
      </div>)}
      <div className={styles.veld}>
        <label className="form-label" htmlFor="achtergrond-sync">{vertaalTaal('auto.synchroniseren_elke_minuten_af8332af')}<Tip bij="achtergrond-sync" /></label>
        <div className="input-group"><input className="form-control" id="achtergrond-sync" type="number" min={0} max={1440} step={1} value={waarden.syncMinuten} onChange={e => wijzig('syncMinuten', e.target.value === '' ? 0 : Number(e.target.value))} /><span className="input-group-text">{vertaalTaal('auto.min_c98f4557')}</span></div>
        <small>{vertaalTaal('auto.0_alleen_handmatig_8e4a498c')}</small>
      </div>
      <div className={styles.acties}><button className="btn btn-primary" type="submit" disabled={!gewijzigd || bezig}>{bezig ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button></div>
    </fieldset></Paneel>
    {melding && <p role="status">{melding}</p>}
    {fout && <p role="alert" className={styles.fout}>{fout}</p>}
  </form>
}
