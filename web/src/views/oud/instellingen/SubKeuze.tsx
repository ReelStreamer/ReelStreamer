// Subcategorieën van een zoekprofiel kiezen uit een lijst die bij de categorie hoort; de codes onthouden we zelf.
import { vertaalTaal } from '@/taal'
import { SUBFILTERS } from '@/views/spots/filters'
import type { Categorie } from '@/api/typen'

const metCode = (slug: string) => SUBFILTERS[slug as Categorie].filter(f => f.code)

export const subNaam = (slug: string | undefined, code: string) => (slug ? metCode(slug).find(f => f.code === code)?.label : undefined) ?? code

export function SubKeuze({ slug, waarde, wijzig }: { slug: string | undefined; waarde: string; wijzig: (waarde: string) => void }) {
  const gekozen = waarde.split(',').filter(Boolean)
  const vrij = slug ? metCode(slug).filter(f => !gekozen.includes(f.code!)) : []
  const groepen = [...new Set(vrij.map(f => f.group!))]

  return <div>
    <label className="d-block">{vertaalTaal('auto.subcategorie_d0c1821c')}
      <select className="form-select" value="" disabled={!slug} onChange={e => wijzig([...gekozen, e.target.value].join(','))}>
        <option value="">{slug ? vertaalTaal('auto.kies_om_toe_te_voegen_19edcc28') : vertaalTaal('auto.kies_eerst_een_categorie_1a82a191')}</option>
        {groepen.map(groep => <optgroup key={groep} label={groep}>
          {vrij.filter(f => f.group === groep).map(f => <option key={f.code} value={f.code}>{f.label.split(' · ').pop()}</option>)}
        </optgroup>)}
      </select>
    </label>
    <div className="d-flex flex-wrap gap-1 mt-1">
      {gekozen.map(code => <button key={code} type="button" className="btn btn-sm btn-outline-primary" title={vertaalTaal('auto.verwijderen_f69c8424')}
        onClick={() => wijzig(gekozen.filter(c => c !== code).join(','))}>{subNaam(slug, code)} ✕</button>)}
    </div>
  </div>
}
