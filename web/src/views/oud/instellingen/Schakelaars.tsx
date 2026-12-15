// Aan/uit-schakelaars voor lijsten waarin je dingen verbergt, in drie kolommen.
import { vertaalTaal } from '@/taal'
import type { CSSProperties } from 'react'

// Nooit meer dan drie kolommen; is er minder ruimte dan 10rem per kolom, dan komen ze onder elkaar.
export const DRIE_KOLOMMEN: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(max(10rem, calc((100% - 2rem) / 3)), 1fr))', gap: '.35rem 1rem' }

type Keuze = { verborgen: string[]; wijzig: (verborgen: string[]) => void }

export function AanUit({ sleutel, naam, verborgen, wijzig }: Keuze & { sleutel: string; naam: string }) {
  return <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle">
    <input role="switch" className="form-check-input" type="checkbox" checked={!verborgen.includes(sleutel)} onChange={e => wijzig(e.target.checked ? verborgen.filter(v => v !== sleutel) : [...verborgen, sleutel])} />
  </span> {naam}</label>
}

export function AllesAanUit({ sleutels, verborgen, wijzig }: Keuze & { sleutels: string[] }) {
  const allesAan = !sleutels.some(s => verborgen.includes(s))
  const zonder = verborgen.filter(v => !sleutels.includes(v))
  return <button type="button" className="btn btn-sm btn-link py-0" onClick={() => wijzig(allesAan ? [...zonder, ...sleutels] : zonder)}>{allesAan ? vertaalTaal('auto.alles_uit_4d582312') : vertaalTaal('auto.alles_aan_e164dc48')}</button>
}
