import { vertaalTaal } from '@/taal'
import KaartPluginKnoppen from '../KaartPluginKnoppen'
import { GenreKeuze } from '../GenreKeuze'
import { FilterbalkKeuze } from '../FilterbalkKeuze'
import Tip from '../Tip'
import { useState } from 'react'
import styles from '../Instellingen.module.css'
import { CATEGORIEEN } from '../../../spots/filterState/categorieen'
import { STANDAARD_WEERGAVE, CATEGORIE_SUBCODE, leesWeergave, schrijfWeergave, type Hoofdcategorie, type SpotWeergaveInstellingen } from '../../../spots/filterState/weergaveInstellingen'
import Paneel from '@/ui/Paneel'
import PaneelKolommen from '@/ui/PaneelKolommen'

export function WeergaveInstellingenFormulier() {
  const [waarden, zetWaarden] = useState(leesWeergave)
  const wijzig = (nieuw: SpotWeergaveInstellingen) => { zetWaarden(nieuw); schrijfWeergave(nieuw) }
  const wijzigHoofd = (sleutel: Hoofdcategorie, aan: boolean) => wijzig({ ...waarden, hoofdcategorieen: { ...waarden.hoofdcategorieen, [sleutel]: aan } })
  const wijzigSub = (sleutel: keyof SpotWeergaveInstellingen['subcategorieen'], aan: boolean) => wijzig({ ...waarden, subcategorieen: { ...waarden.subcategorieen, [sleutel]: aan } })
  const wijzigKaart = (sleutel: keyof SpotWeergaveInstellingen['kaartvelden'], aan: boolean) => wijzig({ ...waarden, kaartvelden: { ...waarden.kaartvelden, [sleutel]: aan } })
  const hoofdcategorieen: { sleutel: Hoofdcategorie; label: string }[] = [
    { sleutel: 'beeld', label: 'Beeld' }, { sleutel: 'geluid', label: 'Geluid' },
    { sleutel: 'spellen', label: 'Spellen' }, { sleutel: 'applicaties', label: 'Applicaties' },
  ]
  return <div>
    <h3 className="visually-hidden">{vertaalTaal('auto.overzicht_794394ff')}</h3>
    <PaneelKolommen opslag="instellingen-panelen-weergave" blokken={{
      "Hoofdcategorieën": <Paneel titel="Hoofdcategorieën"><fieldset className={styles.velden}>
      <legend className="visually-hidden">{vertaalTaal('auto.hoofdcategorieen_ba876307')}</legend>
      {hoofdcategorieen.map(c => <label key={c.sleutel}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.hoofdcategorieen[c.sleutel]} onChange={e => wijzigHoofd(c.sleutel, e.target.checked)} /></span> {c.label}</label>)}
    </fieldset></Paneel>,
      "Subcategorieën": <Paneel titel="Subcategorieën"><fieldset className={styles.velden}>
      <legend className="visually-hidden">{vertaalTaal('auto.subcategorieen_6db64461')}</legend>
      {CATEGORIEEN.filter(c => CATEGORIE_SUBCODE[c.id]).map(c => <label key={c.id}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.subcategorieen[c.id as keyof SpotWeergaveInstellingen['subcategorieen']]} onChange={e => wijzigSub(c.id as keyof SpotWeergaveInstellingen['subcategorieen'], e.target.checked)} /></span> {c.naam}</label>)}
    </fieldset></Paneel>,
      "Genres": <Paneel titel="Genres"><GenreKeuze verborgen={waarden.verborgenGenres ?? []} wijzig={verborgenGenres => wijzig({ ...waarden, verborgenGenres })} /></Paneel>,
      "Filterbalk": <Paneel titel="Filterbalk"><FilterbalkKeuze verborgen={waarden.verborgenBalk ?? []} wijzig={verborgenBalk => wijzig({ ...waarden, verborgenBalk })} /></Paneel>,
      "Lijst": <Paneel titel="Lijst"><div className={styles.formulier}>
    <div className={styles.veld}>
      <label className="form-label" htmlFor="weergave-indeling">{vertaalTaal('auto.standaardweergave_fb207949')}<Tip bij="weergave-indeling" /></label>
      <select className="form-select" id="weergave-indeling" value={waarden.indeling} onChange={e => wijzig({ ...waarden, indeling: e.target.value as SpotWeergaveInstellingen['indeling'] })}>
        <option value="kaarten">{vertaalTaal('auto.kaarten_8a16ef65')}</option><option value="lijst">{vertaalTaal('auto.lijst_36fbe1d3')}</option>
      </select>
    </div>
    <div className={styles.veld}>
      <label className="form-label" htmlFor="weergave-per-pagina">{vertaalTaal('auto.aantal_per_pagina_4230c05f')}<Tip bij="weergave-per-pagina" /></label>
      <select className="form-select" id="weergave-per-pagina" value={waarden.perPagina} onChange={e => wijzig({ ...waarden, perPagina: Number(e.target.value) as SpotWeergaveInstellingen['perPagina'] })}>
        {[25, 50, 100, 200].map(aantal => <option key={aantal} value={aantal}>{aantal}</option>)}
      </select>
    </div>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.gegroepeerd} onChange={e => wijzig({ ...waarden, gegroepeerd: e.target.checked })} /></span> {vertaalTaal('auto.versies_groeperen_c1d56245')}<Tip bij="weergave-groeperen" /></label>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.autoLaden} onChange={e => wijzig({ ...waarden, autoLaden: e.target.checked })} /></span> {vertaalTaal('auto.automatisch_bijladen_bij_scrollen_9cf4bbe5')}<Tip bij="weergave-autoladen" /></label>
    </div></Paneel>,
      "Paneelknoppen": <Paneel titel="Paneelknoppen"><div className={styles.formulier}>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" aria-label={vertaalTaal('auto.paneelknop_minimaliseren_tonen_a7a8652d')} className="form-check-input" type="checkbox" checked={waarden.toonPaneelMinimaliseren !== false} onChange={e => wijzig({ ...waarden, toonPaneelMinimaliseren: e.target.checked })} /></span> {vertaalTaal('auto.minimaliseerknop_tonen_standaard_aan_4a3567ff')}</label>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" aria-label={vertaalTaal('auto.paneelknop_volledig_scherm_tonen_50dcc684')} className="form-check-input" type="checkbox" checked={waarden.toonPaneelVolledigScherm === true} onChange={e => wijzig({ ...waarden, toonPaneelVolledigScherm: e.target.checked })} /></span> {vertaalTaal('auto.volledig_schermknop_tonen_standaard_uit_0152dff3')}</label>
    </div></Paneel>,
      "Op kaarten tonen": <Paneel titel="Op kaarten tonen"><fieldset className={styles.velden}>
      <legend className="visually-hidden">{vertaalTaal('auto.op_kaarten_tonen_1aea12e2')}</legend>
      {([["imdb", "IMDb-cijfer"], ["rottenTomatoes", "Rotten Tomatoes-cijfer"], ["reacties", "Reacties"], ["grootte", "Grootte"], ["afzender", "Afzender"], ["datum", "Datum"], ["ster", "Ster (favoriet)"], ["nzb", "NZB-knop"], ["ddl", "DDL-knop (direct downloaden)"], ["speel", "Speel-knop (afspelen in de browser)"], ["sab", "SAB-knop (SABnzbd)"]] as const).map(([sleutel, label]) =>
        <label key={sleutel}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.kaartvelden[sleutel]} onChange={e => wijzigKaart(sleutel, e.target.checked)} /></span> {label}</label>)}
      <KaartPluginKnoppen verborgen={waarden.verborgenKnoppen ?? []} wijzig={verborgenKnoppen => wijzig({ ...waarden, verborgenKnoppen })} />
    </fieldset></Paneel>,
    }} />





    <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => wijzig({ ...STANDAARD_WEERGAVE, detail: waarden.detail, toonBeschikbaarheid: waarden.toonBeschikbaarheid, hoofdcategorieen: { ...STANDAARD_WEERGAVE.hoofdcategorieen }, subcategorieen: { ...STANDAARD_WEERGAVE.subcategorieen }, kaartvelden: { ...STANDAARD_WEERGAVE.kaartvelden }, verborgenKnoppen: [], verborgenGenres: [], verborgenBalk: [] })}>{vertaalTaal('auto.standaard_herstellen_ce481985')}</button>
    <p className="mt-3 mb-0">{vertaalTaal('auto.wijzigingen_worden_op_dit_apparaat_meteen_bewaard_20dcd68d')}</p>
  </div>
}
