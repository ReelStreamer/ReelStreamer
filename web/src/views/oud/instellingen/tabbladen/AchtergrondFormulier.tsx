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
      zetFout('Vul een geheel getal van 0 tot en met 1440 in.')
      return
    }
    zetBezig(true)
    zetMelding('')
    zetFout('')
    try {
      const opgeslagen = await api.achtergrondInstellingenOpslaan(waarden)
      zetWaarden(opgeslagen)
      bijwerken(opgeslagen)
      zetMelding('Opgeslagen')
    } catch (e) {
      zetFout(e instanceof Error ? e.message : 'Opslaan is mislukt.')
    } finally { zetBezig(false) }
  }

  return <form noValidate onSubmit={opslaan}>
    <Paneel titel="Achtergrond"><fieldset disabled={bezig} className={styles.velden}>
      <legend className="visually-hidden">Achtergrond</legend>
      <div className={styles.veld}>
        <label className="form-label" htmlFor="achtergrond-periode">Periode<Tip bij="achtergrond-periode" /></label>
        <select className="form-select" id="achtergrond-periode" value={periodeWaarde} onChange={e => wijzig('periodeDagen', e.target.value === 'alles' ? null : Number(e.target.value))}>
          {afwijkendePeriode && <option value={periodeWaarde}>{waarden.periodeDagen} dagen</option>}
          {periodes.map(p => <option key={p.dagen} value={p.dagen}>{p.label}</option>)}
          <option value="alles">Alles</option>
        </select>
        <small>Geldt voor de eerste synchronisatie; een langere periode haalt geen oudere spots alsnog op.</small>
      </div>
      {([
        ['afbeeldingen', 'Afbeeldingen'], ['beschrijvingen', 'Beschrijvingen'], ['reacties', 'Reacties'],
      ] as const).map(([naam, label]) => <div className={styles.veld} key={naam}>
        <label className="form-label" htmlFor={`achtergrond-${naam}`}>{label}<Tip bij={`achtergrond-${naam}`} /></label>
        <span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" id={`achtergrond-${naam}`} type="checkbox" checked={waarden[naam]} onChange={e => wijzig(naam, e.target.checked)} /></span>
        <small>Vooraf laden kost schijfruimte en verbindingen.</small>
      </div>)}
      <div className={styles.veld}>
        <label className="form-label" htmlFor="achtergrond-sync">Synchroniseren elke (minuten)<Tip bij="achtergrond-sync" /></label>
        <div className="input-group"><input className="form-control" id="achtergrond-sync" type="number" min={0} max={1440} step={1} value={waarden.syncMinuten} onChange={e => wijzig('syncMinuten', e.target.value === '' ? 0 : Number(e.target.value))} /><span className="input-group-text">min</span></div>
        <small>0 = alleen handmatig</small>
      </div>
      <div className={styles.acties}><button className="btn btn-primary" type="submit" disabled={!gewijzigd || bezig}>{bezig ? 'Opslaan…' : 'Opslaan'}</button></div>
    </fieldset></Paneel>
    {melding && <p role="status">{melding}</p>}
    {fout && <p role="alert" className={styles.fout}>{fout}</p>}
  </form>
}
