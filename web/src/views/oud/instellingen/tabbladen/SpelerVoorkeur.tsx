import { vertaalTaal } from '@/taal'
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
    <h3 className="visually-hidden">{vertaalTaal('auto.waar_speelt_de_film_d258dec5')}</h3>
    <label className="form-label" htmlFor="speler-weergave">{vertaalTaal('auto.weergave_5bcc00d3')}<Tip bij="speler-weergave" /></label>{' '}
    <select className="form-select" id="speler-weergave" value={weergave} onChange={e => { const waarde = e.target.value as Parameters<typeof bewaarSpelerWeergave>[0]; zetWeergave(waarde); bewaarSpelerWeergave(waarde) }}>
      <option value="pagina">{vertaalTaal('auto.in_de_pagina_c4165f49')}</option><option value="popup">{vertaalTaal('auto.pop_up_over_de_pagina_2acd660f')}</option><option value="venster">{vertaalTaal('auto.nieuw_venster_c80b4316')}</option><option value="tabblad">{vertaalTaal('auto.nieuw_tabblad_340e764b')}</option>
    </select>
    <p>{vertaalTaal('auto.je_keuze_wordt_op_dit_apparaat_bewaard_cce143be')}</p>
    </div></Paneel>,
      "Formaat speler en lezer": <Paneel titel="Formaat speler en lezer"><div className={styles.formulier}>
        <label className="form-label" htmlFor="speler-formaat">{vertaalTaal('auto.videospeler_47da8209')} {maten.speler}{vertaalTaal('auto.van_het_scherm_035cdb1c')}</label>
        <input id="speler-formaat" className="form-range" type="range" min="50" max="100" step="5" value={maten.speler} onChange={e => wijzigMaat('speler', Number(e.target.value))} />
        <label className="form-label" htmlFor="lezer-formaat">{vertaalTaal('auto.boekenlezer_27bd952f')} {maten.lezer}{vertaalTaal('auto.van_het_scherm_035cdb1c')}</label>
        <input id="lezer-formaat" className="form-range" type="range" min="50" max="100" step="5" value={maten.lezer} onChange={e => wijzigMaat('lezer', Number(e.target.value))} />
        <label className="form-label" htmlFor="speler-laadscherm-transparantie">{vertaalTaal('auto.transparantie_laadscherm_6dd07f73')} {laadTransparantie}%</label>
        <input id="speler-laadscherm-transparantie" className="form-range" type="range" min="0" max="85" step="5" value={laadTransparantie} onChange={e => { const waarde = Number(e.target.value); zetLaadTransparantie(waarde); bewaarLaadschermTransparantie(waarde) }} />
        <label className="form-label" htmlFor="speler-buffer">{vertaalTaal('auto.live_streaming_eerst_zoveel_seconden_bufferen_leeg_u_db154389')} {BUFFER_MINIMUM})</label>
        <input id="speler-buffer" className="form-control" type="number" min={BUFFER_MINIMUM} max={BUFFER_MAXIMUM} placeholder={vertaalTaal('auto.uit_4cc7cd9d')} value={buffer} onChange={e => kiesBuffer(e.target.value)} onBlur={() => zetBuffer(String(leesBufferSeconden() || ''))} />
        <label className="form-label" htmlFor="speler-buffer-soort">{vertaalTaal('auto.wanneer_beginnen_71e0ee7b')}</label>
        <select id="speler-buffer-soort" className="form-select" disabled={!buffer} value={slim ? "slim" : "altijd"} onChange={e => { const s = e.target.value === 'slim'; zetSlim(s); bewaarBufferSlim(s) }}>
          <option value="altijd">{vertaalTaal('auto.altijd_eerst_de_volle_buffer_c013c353')}</option>
          <option value="slim">{vertaalTaal('auto.slim_eerder_als_het_laden_sneller_gaat_dan_het_afspe_9b0afb28')}</option>
        </select>
        <p>{vertaalTaal('auto.wijzigingen_gelden_bij_de_volgende_keer_openen_100_g_82ba139d')}</p>
      </div></Paneel>,
      "Ondertitels": <Paneel titel="Ondertitels"><div className={styles.formulier}><h3 className="visually-hidden">{vertaalTaal('auto.ondertitels_e0f24a36')}</h3>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={ondertitels.aan} onChange={e => wijzigOndertitels({ aan: e.target.checked, taal: e.target.checked ? ondertitels.taal === 'uit' ? "nl" : ondertitels.taal : "uit" })} /></span> {vertaalTaal('auto.ondertitels_standaard_aan_2160493e')}<Tip bij="ondertitels-aan" /></label>
    <label className="form-label" htmlFor="ondertitel-standaardtaal">{vertaalTaal('auto.standaardtaal_ondertitels_b9e722d0')}<Tip bij="ondertitel-standaardtaal" /></label>
    <select className="form-select" id="ondertitel-standaardtaal" value={ondertitels.taal} onChange={e => { const taal = e.target.value as 'nl' | 'en' | 'uit'; wijzigOndertitels({ aan: taal !== 'uit', taal }) }}>
      <option value="nl">{vertaalTaal('auto.nederlands_dc188393')}</option><option value="en">{vertaalTaal('auto.english_1b9ae0bb')}</option><option value="uit">{vertaalTaal('auto.uit_af53f83d')}</option>
    </select>
    </div></Paneel>,
      "Externe spelers": <Paneel titel="Externe spelers">
    <p>{vertaalTaal('auto.welke_spelers_je_onder_meer_in_de_videospeler_ziet_m_866cf9b1')}</p>
    <div className="form-check form-switch mb-3">
      <input id="extern-auto" role="switch" className="form-check-input" type="checkbox" checked={keuze.autoVerberg} onChange={e => zetKeuze({ ...keuze, autoVerberg: e.target.checked })} />
      <label className="form-check-label" htmlFor="extern-auto">{vertaalTaal('auto.automatisch_verbergen_wat_niet_op_het_apparaat_werkt_913a48f0')}</label>
      <div className="small text-muted">{vertaalTaal('auto.staat_potplayer_aan_en_kijk_je_op_een_mac_dan_zie_je_6c95202d')}</div>
    </div>
    {keuzeFout && <p role="alert" className="text-danger">{keuzeFout}</p>}
    <div className="table-responsive"><table className="table table-hover align-middle mb-0">
      <thead><tr><th>{vertaalTaal('auto.speler_d50d0114')}</th>{SYSTEMEN.map(([id, naam]) => <th key={id} className={`text-center${id === systeem() ? "table-active" : ''}`}>{naam}{id === systeem() && <div className="small fw-normal text-muted">{vertaalTaal('auto.dit_apparaat_f9aa2140')}</div>}</th>)}<th className="text-center">{vertaalTaal('auto.tonen_1d951cdd')}</th></tr></thead>
      <tbody>{spelers.map(speler => <tr key={speler.id}>
        <td><label className="fw-bold" htmlFor={`extern-${speler.id}`}>{speler.naam}</label><div className="small text-muted">{speler.uitleg}</div>{speler.aan && !speler.zichtbaar && <div className="small text-warning-emphasis">{vertaalTaal('auto.op_dit_apparaat_verborgen_5358bb21')}</div>}</td>
        {SYSTEMEN.map(([id, naam]) => <td key={id} className={`text-center${id === systeem() ? "table-active" : ''}`}>{speler.voor.includes(id) && <span aria-label={vertaalTaal('auto.werkt_op_naam_6e69dac2', { naam: naam })}>✔</span>}</td>)}
        <td><div className="form-check form-switch d-flex justify-content-center mb-0"><input id={`extern-${speler.id}`} role="switch" className="form-check-input" type="checkbox" checked={speler.aan} onChange={e => zetKeuze({ ...keuze, keuzes: { ...keuze.keuzes, [speler.id]: e.target.checked } })} /></div></td>
      </tr>)}</tbody>
    </table></div>
    </Paneel>,
    }} />



  </div>
}
