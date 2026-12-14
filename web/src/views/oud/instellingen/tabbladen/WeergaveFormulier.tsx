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
    <h3 className="visually-hidden">Weergave</h3>
    <PaneelKolommen opslag="instellingen-panelen-weergave" blokken={{
      "Hoofdcategorieën": <Paneel titel="Hoofdcategorieën"><fieldset className={styles.velden}>
      <legend className="visually-hidden">Hoofdcategorieën</legend>
      {hoofdcategorieen.map(c => <label key={c.sleutel}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.hoofdcategorieen[c.sleutel]} onChange={e => wijzigHoofd(c.sleutel, e.target.checked)} /></span> {c.label}</label>)}
    </fieldset></Paneel>,
      "Subcategorieën": <Paneel titel="Subcategorieën"><fieldset className={styles.velden}>
      <legend className="visually-hidden">Subcategorieën</legend>
      {CATEGORIEEN.filter(c => CATEGORIE_SUBCODE[c.id]).map(c => <label key={c.id}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.subcategorieen[c.id as keyof SpotWeergaveInstellingen['subcategorieen']]} onChange={e => wijzigSub(c.id as keyof SpotWeergaveInstellingen['subcategorieen'], e.target.checked)} /></span> {c.naam}</label>)}
    </fieldset></Paneel>,
      "Genres": <Paneel titel="Genres"><GenreKeuze verborgen={waarden.verborgenGenres ?? []} wijzig={verborgenGenres => wijzig({ ...waarden, verborgenGenres })} /></Paneel>,
      "Filterbalk": <Paneel titel="Filterbalk"><FilterbalkKeuze verborgen={waarden.verborgenBalk ?? []} wijzig={verborgenBalk => wijzig({ ...waarden, verborgenBalk })} /></Paneel>,
      "Lijst": <Paneel titel="Lijst"><div className={styles.formulier}>
    <div className={styles.veld}>
      <label className="form-label" htmlFor="weergave-indeling">Standaardweergave<Tip bij="weergave-indeling" /></label>
      <select className="form-select" id="weergave-indeling" value={waarden.indeling} onChange={e => wijzig({ ...waarden, indeling: e.target.value as SpotWeergaveInstellingen['indeling'] })}>
        <option value="kaarten">Kaarten</option><option value="lijst">Lijst</option>
      </select>
    </div>
    <div className={styles.veld}>
      <label className="form-label" htmlFor="weergave-per-pagina">Aantal per pagina<Tip bij="weergave-per-pagina" /></label>
      <select className="form-select" id="weergave-per-pagina" value={waarden.perPagina} onChange={e => wijzig({ ...waarden, perPagina: Number(e.target.value) as SpotWeergaveInstellingen['perPagina'] })}>
        {[25, 50, 100, 200].map(aantal => <option key={aantal} value={aantal}>{aantal}</option>)}
      </select>
    </div>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.gegroepeerd} onChange={e => wijzig({ ...waarden, gegroepeerd: e.target.checked })} /></span> Versies groeperen<Tip bij="weergave-groeperen" /></label>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.autoLaden} onChange={e => wijzig({ ...waarden, autoLaden: e.target.checked })} /></span> Automatisch bijladen bij scrollen<Tip bij="weergave-autoladen" /></label>
    </div></Paneel>,
      "Detailpagina": <Paneel titel="Detailpagina"><label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" aria-label="Usenet-beschikbaarheid tonen" className="form-check-input" type="checkbox" checked={waarden.toonBeschikbaarheid === true} onChange={e => wijzig({ ...waarden, toonBeschikbaarheid: e.target.checked })} /></span> Usenet-beschikbaarheid tonen (standaard uit)</label></Paneel>,
      "Paneelknoppen": <Paneel titel="Paneelknoppen"><div className={styles.formulier}>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" aria-label="Paneelknop minimaliseren tonen" className="form-check-input" type="checkbox" checked={waarden.toonPaneelMinimaliseren !== false} onChange={e => wijzig({ ...waarden, toonPaneelMinimaliseren: e.target.checked })} /></span> Minimaliseerknop tonen (standaard aan)</label>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" aria-label="Paneelknop volledig scherm tonen" className="form-check-input" type="checkbox" checked={waarden.toonPaneelVolledigScherm === true} onChange={e => wijzig({ ...waarden, toonPaneelVolledigScherm: e.target.checked })} /></span> Volledig-schermknop tonen (standaard uit)</label>
    </div></Paneel>,
      "Op kaarten tonen": <Paneel titel="Op kaarten tonen"><fieldset className={styles.velden}>
      <legend className="visually-hidden">Op kaarten tonen</legend>
      {([["imdb", "IMDb-cijfer"], ["reacties", "Reacties"], ["grootte", "Grootte"], ["afzender", "Afzender"], ["datum", "Datum"], ["ster", "Ster (favoriet)"], ["nzb", "NZB-knop"], ["ddl", "DDL-knop (direct downloaden)"], ["speel", "Speel-knop (afspelen in de browser)"], ["sab", "SAB-knop (SABnzbd)"]] as const).map(([sleutel, label]) =>
        <label key={sleutel}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.kaartvelden[sleutel]} onChange={e => wijzigKaart(sleutel, e.target.checked)} /></span> {label}</label>)}
      <KaartPluginKnoppen verborgen={waarden.verborgenKnoppen ?? []} wijzig={verborgenKnoppen => wijzig({ ...waarden, verborgenKnoppen })} />
    </fieldset></Paneel>,
    }} />





    <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => wijzig({ ...STANDAARD_WEERGAVE, hoofdcategorieen: { ...STANDAARD_WEERGAVE.hoofdcategorieen }, subcategorieen: { ...STANDAARD_WEERGAVE.subcategorieen }, kaartvelden: { ...STANDAARD_WEERGAVE.kaartvelden }, verborgenKnoppen: [], verborgenGenres: [], verborgenBalk: [] })}>Standaard herstellen</button>
    <p className="mt-3 mb-0">Wijzigingen worden op dit apparaat meteen bewaard.</p>
  </div>
}
