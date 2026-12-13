import Tip from '../Tip'
import { useState } from 'react'
import styles from '../Instellingen.module.css'
import { BUFFER_MAXIMUM, BUFFER_MINIMUM, bewaarBufferSeconden, bewaarBufferSlim, leesBufferSlim, bewaarLaadschermTransparantie, bewaarSpelerWeergave, leesBufferSeconden, leesLaadschermTransparantie, leesSpelerWeergave } from '../../../speler/components/spelerWeergave'
import { externeSpelers, useSpelerKeuze, systeem, SYSTEMEN } from '../../../speler/components/externeSpelers'
import { bewaarOndertitelVoorkeur, leesOndertitelVoorkeur } from '../../../../onderdelen/voorkeuren'
import { bewaarVensterMaten, leesVensterMaten, type VensterMaten } from '../../../speler/components/vensterMaat'
import Paneel from '@/ui/Paneel'
import PaneelKolommen from '@/ui/PaneelKolommen'

export function SpelerVoorkeur() {
  const [weergave, zetWeergave] = useState(leesSpelerWeergave)
  const [laadTransparantie, zetLaadTransparantie] = useState(leesLaadschermTransparantie)
  const [buffer, zetBuffer] = useState(() => String(leesBufferSeconden() || ''))
  const [slim, zetSlim] = useState(leesBufferSlim)
  const kiesBuffer = (waarde: string) => { zetBuffer(waarde); bewaarBufferSeconden(Number(waarde)) }
  const [maten, zetMaten] = useState(leesVensterMaten)
  const { keuze, zet: zetKeuze, fout: keuzeFout } = useSpelerKeuze()
  const spelers = externeSpelers(keuze)
  const [ondertitels, zetOndertitels] = useState(leesOndertitelVoorkeur)
  const wijzigOndertitels = (nieuw: ReturnType<typeof leesOndertitelVoorkeur>) => { zetOndertitels(nieuw); bewaarOndertitelVoorkeur(nieuw) }
  const wijzigMaat = (naam: keyof VensterMaten, waarde: number) => zetMaten(huidig => { const nieuw = { ...huidig, [naam]: waarde }; bewaarVensterMaten(nieuw); return nieuw })
  return <div>
    <PaneelKolommen opslag="instellingen-panelen-speler" blokken={{
      "Waar speelt de film?": <Paneel titel="Waar speelt de film?"><div className={styles.formulier}>
    <h3 className="visually-hidden">Waar speelt de film?</h3>
    <label className="form-label" htmlFor="speler-weergave">Weergave<Tip bij="speler-weergave" /></label>{' '}
    <select className="form-select" id="speler-weergave" value={weergave} onChange={e => { const waarde = e.target.value as Parameters<typeof bewaarSpelerWeergave>[0]; zetWeergave(waarde); bewaarSpelerWeergave(waarde) }}>
      <option value="pagina">In de pagina</option><option value="popup">Pop-up over de pagina</option><option value="venster">Nieuw venster</option><option value="tabblad">Nieuw tabblad</option>
    </select>
    <p>Je keuze wordt op dit apparaat bewaard.</p>
    </div></Paneel>,
      "Formaat speler en lezer": <Paneel titel="Formaat speler en lezer"><div className={styles.formulier}>
        <label className="form-label" htmlFor="speler-formaat">Videospeler: {maten.speler}% van het scherm</label>
        <input id="speler-formaat" className="form-range" type="range" min="50" max="100" step="5" value={maten.speler} onChange={e => wijzigMaat('speler', Number(e.target.value))} />
        <label className="form-label" htmlFor="lezer-formaat">Boekenlezer: {maten.lezer}% van het scherm</label>
        <input id="lezer-formaat" className="form-range" type="range" min="50" max="100" step="5" value={maten.lezer} onChange={e => wijzigMaat('lezer', Number(e.target.value))} />
        <label className="form-label" htmlFor="speler-laadscherm-transparantie">Transparantie laadscherm: {laadTransparantie}%</label>
        <input id="speler-laadscherm-transparantie" className="form-range" type="range" min="0" max="85" step="5" value={laadTransparantie} onChange={e => { const waarde = Number(e.target.value); zetLaadTransparantie(waarde); bewaarLaadschermTransparantie(waarde) }} />
        <label className="form-label" htmlFor="speler-buffer">Live streaming: eerst zoveel seconden bufferen (leeg = uit, minimaal {BUFFER_MINIMUM})</label>
        <input id="speler-buffer" className="form-control" type="number" min={BUFFER_MINIMUM} max={BUFFER_MAXIMUM} placeholder="uit" value={buffer} onChange={e => kiesBuffer(e.target.value)} onBlur={() => zetBuffer(String(leesBufferSeconden() || ''))} />
        <label className="form-label" htmlFor="speler-buffer-soort">Wanneer beginnen</label>
        <select id="speler-buffer-soort" className="form-select" disabled={!buffer} value={slim ? 'slim' : 'altijd'} onChange={e => { const s = e.target.value === 'slim'; zetSlim(s); bewaarBufferSlim(s) }}>
          <option value="altijd">Altijd eerst de volle buffer</option>
          <option value="slim">Slim: eerder als het laden sneller gaat dan het afspelen</option>
        </select>
        <p>Wijzigingen gelden bij de volgende keer openen. 100% gebruikt het hele scherm.</p>
      </div></Paneel>,
      "Ondertitels": <Paneel titel="Ondertitels"><div className={styles.formulier}><h3 className="visually-hidden">Ondertitels</h3>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={ondertitels.aan} onChange={e => wijzigOndertitels({ aan: e.target.checked, taal: e.target.checked ? ondertitels.taal === 'uit' ? 'nl' : ondertitels.taal : 'uit' })} /></span> Ondertitels standaard aan<Tip bij="ondertitels-aan" /></label>
    <label className="form-label" htmlFor="ondertitel-standaardtaal">Standaardtaal ondertitels<Tip bij="ondertitel-standaardtaal" /></label>
    <select className="form-select" id="ondertitel-standaardtaal" value={ondertitels.taal} onChange={e => { const taal = e.target.value as 'nl' | 'en' | 'uit'; wijzigOndertitels({ aan: taal !== 'uit', taal }) }}>
      <option value="nl">Nederlands</option><option value="en">English</option><option value="uit">Uit</option>
    </select>
    </div></Paneel>,
      "Externe spelers": <Paneel titel="Externe spelers">
    <p>Welke spelers je onder "Meer" in de videospeler ziet. Met accounts geldt je keuze op al je apparaten.</p>
    <div className="form-check form-switch mb-3">
      <input id="extern-auto" role="switch" className="form-check-input" type="checkbox" checked={keuze.autoVerberg} onChange={e => zetKeuze({ ...keuze, autoVerberg: e.target.checked })} />
      <label className="form-check-label" htmlFor="extern-auto">Automatisch verbergen wat niet op het apparaat werkt</label>
      <div className="small text-muted">Staat PotPlayer aan en kijk je op een Mac, dan zie je hem daar niet.</div>
    </div>
    {keuzeFout && <p role="alert" className="text-danger">{keuzeFout}</p>}
    <div className="table-responsive"><table className="table table-hover align-middle mb-0">
      <thead><tr><th>Speler</th>{SYSTEMEN.map(([id, naam]) => <th key={id} className={`text-center${id === systeem() ? ' table-active' : ''}`}>{naam}{id === systeem() && <div className="small fw-normal text-muted">dit apparaat</div>}</th>)}<th className="text-center">Tonen</th></tr></thead>
      <tbody>{spelers.map(speler => <tr key={speler.id}>
        <td><label className="fw-bold" htmlFor={`extern-${speler.id}`}>{speler.naam}</label><div className="small text-muted">{speler.uitleg}</div>{speler.aan && !speler.zichtbaar && <div className="small text-warning-emphasis">Op dit apparaat verborgen</div>}</td>
        {SYSTEMEN.map(([id, naam]) => <td key={id} className={`text-center${id === systeem() ? ' table-active' : ''}`}>{speler.voor.includes(id) && <span aria-label={`Werkt op ${naam}`}>✔</span>}</td>)}
        <td><div className="form-check form-switch d-flex justify-content-center mb-0"><input id={`extern-${speler.id}`} role="switch" className="form-check-input" type="checkbox" checked={speler.aan} onChange={e => zetKeuze({ ...keuze, keuzes: { ...keuze.keuzes, [speler.id]: e.target.checked } })} /></div></td>
      </tr>)}</tbody>
    </table></div>
    </Paneel>,
    }} />



  </div>
}
