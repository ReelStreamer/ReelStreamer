// Meerdere talen kiezen; bewaard als "nl,en" in de volgorde van aanklikken.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Dropdown, Form } from 'react-bootstrap'

export const TALEN: [string, string][] = [
  ['nl', 'Nederlands'], ['en', 'Engels'], ['de', 'Duits'], ['fr', 'Frans'], ['es', 'Spaans'], ['it', 'Italiaans'], ['pt', 'Portugees'],
  ['sv', 'Zweeds'], ['no', 'Noors'], ['da', 'Deens'], ['fi', 'Fins'], ['is', 'IJslands'], ['pl', 'Pools'], ['cs', 'Tsjechisch'],
  ['sk', 'Slowaaks'], ['hu', 'Hongaars'], ['ro', 'Roemeens'], ['bg', 'Bulgaars'], ['el', 'Grieks'], ['hr', 'Kroatisch'], ['sr', 'Servisch'],
  ['sl', 'Sloveens'], ['et', 'Ests'], ['lv', 'Lets'], ['lt', 'Litouws'], ['ru', 'Russisch'], ['uk', 'Oekraïens'], ['tr', 'Turks'],
  ['ar', 'Arabisch'], ['he', 'Hebreeuws'], ['fa', 'Perzisch'], ['hi', 'Hindi'], ['zh', 'Chinees'], ['ja', 'Japans'], ['ko', 'Koreaans'],
  ['th', 'Thai'], ['vi', 'Vietnamees'], ['id', 'Indonesisch'],
]

export function TalenKeuze({ id, waarde, wijzig }: { id: string; waarde: string; wijzig: (waarde: string) => void }) {
  const gekozen = waarde.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
  // Een code die niet in de lijst staat blijft zichtbaar, zodat je hem ook weer kunt uitzetten.
  const lijst: [string, string][] = [...TALEN, ...gekozen.filter(c => !TALEN.some(([code]) => code === c)).map((c): [string, string] => [c, c])]
  const naam = (code: string) => lijst.find(([c]) => c === code)?.[1] ?? code
  const [zoek, zetZoek] = useState('')
  const term = zoek.trim().toLowerCase()
  const getoond = lijst.filter(([code, label]) => label.toLowerCase().includes(term) || code === term)
  const wissel = (code: string) => wijzig((gekozen.includes(code) ? gekozen.filter(c => c !== code) : [...gekozen, code]).join(','))
  return <Dropdown autoClose="outside" onToggle={() => zetZoek('')}>
    <Dropdown.Toggle id={id} variant="outline-primary" className="w-100 text-start text-wrap">
      {gekozen.length ? gekozen.map(naam).join(', ') : vertaalTaal('auto.kies_talen_d912b457')}
    </Dropdown.Toggle>
    <Dropdown.Menu className="filter-menu filter-menu-breed" renderOnMount={false}>
      <Form.Control size="sm" className="mb-1 w-100" style={{ gridColumn: '1 / -1' }} aria-label={vertaalTaal('auto.taal_zoeken_b9ca8ce1')} placeholder={vertaalTaal('auto.zoek_een_taal_f05c0eda')} autoFocus value={zoek} onChange={e => zetZoek(e.target.value)} />
      {!getoond.length && <span className="dropdown-item-text text-muted">{vertaalTaal('auto.geen_taal_gevonden_d0bd9750')}</span>}
      {getoond.map(([code, label]) => <Dropdown.Item key={code} as="button" type="button" active={gekozen.includes(code)} aria-pressed={gekozen.includes(code)} onClick={() => wissel(code)}>
        {gekozen.includes(code) && <span aria-hidden="true">{gekozen.indexOf(code) + 1}. </span>}{label}
      </Dropdown.Item>)}
    </Dropdown.Menu>
  </Dropdown>
}
