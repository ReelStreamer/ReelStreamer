// Filterbalk boven de posterwand. Alles staat in het adres, dus terugbladeren houdt de keuze vast.
import { vertaalTaal } from '@/taal'
import { useSearchParams } from 'react-router'
import { Badge, Button, Dropdown, Form } from 'react-bootstrap'
import JaarKiezer from './JaarKiezer'
import { useWeergave } from './filterState/useWeergave'
import { filterGroep, filterLabel, type SubFilter } from './filters'

const SORTERINGEN: [string, string][] = [
  ['datum-desc', 'Nieuwste eerst'], ['datum-asc', 'Oudste eerst'], ['titel-asc', 'Titel A–Z'], ['titel-desc', 'Titel Z–A'],
  ['grootte-desc', 'Grootste eerst'], ['grootte-asc', 'Kleinste eerst'], ['afzender-asc', 'Spotter A–Z'], ['afzender-desc', 'Spotter Z–A'],
  ['score-desc', 'Hoogste cijfer'], ['score-asc', 'Laagste cijfer'],
]
const GROEPEN = ['Resolutie', 'Taal/ondertitels', 'Genre', 'Formaat', 'Bron', 'Overig']

type Props = {
  subfilters: SubFilter[]
  gegroepeerd: boolean
  zetGegroepeerd: (aan: boolean) => void
  indeling: 'lijst' | 'kaarten'
  zetIndeling: (indeling: 'lijst' | 'kaarten') => void
  favorieteSpotters: boolean
  alleenSeries: boolean
}

const FilterBalk = ({ subfilters, gegroepeerd, zetGegroepeerd, indeling, zetIndeling, favorieteSpotters, alleenSeries }: Props) => {
  const [adres, zetAdres] = useSearchParams()
  const jaarInAdres = adres.get('jaar') ?? ''

  const zet = (naam: string, waarde: string) => {
    const nieuw = new URLSearchParams(adres)
    if (waarde) nieuw.set(naam, waarde)
    else nieuw.delete(naam)
    zetAdres(nieuw, { replace: true })
  }
  const gekozen = (adres.get('subfilters') ?? '').split(',').filter(Boolean)
  const actief = subfilters.filter((f) => gekozen.includes(f.id))
  const wissel = (id: string) => zet('subfilters', (gekozen.includes(id) ? gekozen.filter((g) => g !== id) : [...gekozen, id]).join(','))
  const bewaard = adres.get('bewaard') === 'true'
  const verborgen = useWeergave().verborgenBalk ?? []
  // Wat nu filtert blijft altijd staan, anders kun je het niet meer uitzetten.
  const toon = (naam: string, inGebruik: unknown) => Boolean(inGebruik) || !verborgen.includes(`${adres.get('categorie') || 'alles'}:${naam}`)

  return (
    <div className="mb-3">
      <div className="d-flex flex-wrap align-items-center gap-2">
      {/* per soort filter een uitklaplijst; je kunt er meerdere aanvinken */}
      <div className="d-contents">
        {GROEPEN.map((groep) => {
          const filters = subfilters.filter((f) => filterGroep(f) === groep)
          if (filters.length === 0) return null
          const aantal = filters.filter((f) => gekozen.includes(f.id)).length
          if (!toon(groep, aantal)) return null
          return (
            <Dropdown key={groep} autoClose="outside">
              <Dropdown.Toggle size="sm" variant={aantal ? "primary" : "outline-primary"}>
                {groep} {aantal > 0 && <Badge bg="light" text="dark">{aantal}</Badge>}
              </Dropdown.Toggle>
              <Dropdown.Menu className={filters.length > 12 ? "filter-menu filter-menu-breed" : "filter-menu"} renderOnMount={false}>
                {filters.map((f) => (
                  <Dropdown.Item key={f.id} as="button" type="button" active={gekozen.includes(f.id)} aria-pressed={gekozen.includes(f.id)} onClick={() => wissel(f.id)}>
                    {gekozen.includes(f.id) && <span aria-hidden="true">✓ </span>}
                    {filterLabel(f)}
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown>
          )
        })}
      </div>
        <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.sorteren_f57af0a9')} value={adres.get('sorteer') ?? 'datum-desc'} onChange={(e) => zet('sorteer', e.target.value)}>
          {SORTERINGEN.map(([waarde, naam]) => <option key={waarde} value={waarde}>{naam}</option>)}
        </Form.Select>
        <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.zoeken_in_909cdf24')} value={adres.get('veld') ?? ''} onChange={(e) => zet('veld', e.target.value)}>
          <option value="">{vertaalTaal('auto.in_alles_fb6abdad')}</option>
          <option value="titel">{vertaalTaal('auto.in_titel_f9595a6e')}</option>
          <option value="spotter">{vertaalTaal('auto.in_spotter_465294dd')}</option>
        </Form.Select>
        {toon('Jaar', jaarInAdres) && <JaarKiezer waarde={jaarInAdres} kies={(jaar) => zet('jaar', jaar)} />}
        {toon('Beginletter', adres.get('beginletter')) && <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.beginletter_c0c17462')} value={adres.get('beginletter') ?? ''} onChange={(e) => zet('beginletter', e.target.value)}>
          <option value="">{vertaalTaal('auto.alle_beginletters_7e51a677')}</option>
          {'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#'.split('').map((letter) => <option key={letter} value={letter}>{letter === '#' ? vertaalTaal('auto.overig_39dfc8cf') : letter}</option>)}
        </Form.Select>}
        {toon('Favorieten', bewaard) && <Button size="sm" variant={bewaard ? "warning" : "outline-secondary"} aria-pressed={bewaard} onClick={() => zet('bewaard', bewaard ? '' : "true")}>{vertaalTaal('auto.favorieten_d82ec71d')}</Button>}
        {toon('Spotters', favorieteSpotters) && <Button size="sm" variant={favorieteSpotters ? "warning" : "outline-secondary"} aria-pressed={favorieteSpotters} onClick={() => zet('favorieteSpotters', favorieteSpotters ? '' : "true")}>{vertaalTaal('auto.spotters_420e8960')}</Button>}
        {adres.get('categorie') === 'series' && <Form.Check type="switch" id="filter-per-serie" className="mb-0" label={vertaalTaal('auto.alleen_series_a0139079')} title={vertaalTaal('auto.elke_serie_een_keer_0c7247e7')} checked={adres.get('perSerie') === 'true'} onChange={(e) => zet('perSerie', e.target.checked ? "true" : '')} />}
        {!adres.get('categorie') && <Form.Check type="switch" id="filter-alleen-series" className="mb-0" label={vertaalTaal('auto.toon_alleen_series_4a25f617')} checked={alleenSeries} onChange={(e) => zet('alleenSeries', e.target.checked ? "true" : '')} />}
        <Form.Check type="switch" id="filter-versies" className="mb-0" label={vertaalTaal('auto.samenvoegen_450c18b7')} title={vertaalTaal('auto.versies_van_dezelfde_titel_samenvoegen_48921ff2')} checked={gegroepeerd} onChange={(e) => zetGegroepeerd(e.target.checked)} />
        {/* het pictogram toont waar je naartoe wisselt */}
        <Button size="sm" variant="outline-primary" className="ms-auto" title={indeling === 'lijst' ? vertaalTaal('auto.toon_als_kaarten_f3b37691') : vertaalTaal('auto.toon_als_lijst_a69a1037')} aria-label={indeling === 'lijst' ? vertaalTaal('auto.toon_als_kaarten_f3b37691') : vertaalTaal('auto.toon_als_lijst_a69a1037')} onClick={() => zetIndeling(indeling === 'lijst' ? "kaarten" : "lijst")}>
          <svg className="sa-icon knop-icoon" aria-hidden="true"><use href={`/icons/sprite.svg#${indeling === 'lijst' ? "grid" : "list"}`}></use></svg>
        </Button>
      </div>

      {actief.length > 0 && (
        <div className="d-flex flex-wrap gap-2 mt-2">
          {actief.map((f) => <Button key={f.id} size="sm" variant="primary" aria-label={vertaalTaal('auto.filter_waarde1_verwijderen_5d5272f3', { waarde1: filterLabel(f) })} onClick={() => wissel(f.id)}>{filterLabel(f)} ✕</Button>)}
          <Button size="sm" variant="link" onClick={() => zet('subfilters', '')}>{vertaalTaal('auto.alles_wissen_cf764d51')}</Button>
        </div>
      )}
    </div>
  )
}

export default FilterBalk
