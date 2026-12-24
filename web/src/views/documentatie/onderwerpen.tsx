import { basis } from './basis'
import { rondleiding } from './rondleiding'
import { praktijk, type Verdieping } from './praktijk'
import { keuzes } from './keuzes'
import { beheerpraktijk } from './beheerpraktijk'
import { Beeld, onderdelen, voorbeelden } from './illustraties'
import { isValidElement, type ReactNode } from 'react'
import { beheer, plugins, type Uitleg } from './beheer'
import { schermen } from './schermen'
import { stappen } from './instellingen'
import { PERSOONLIJKE_INSTELLINGEN_TABS, SERVER_INSTELLINGEN_TABS, type InstellingenTabOptie } from '../oud/instellingen/tabs'
import { Link } from 'react-router'

function platteTekst(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(platteTekst).join(' ')
  if (isValidElement<{ children?: ReactNode }>(node)) return platteTekst(node.props.children)
  return typeof node === 'string' ? node : ''
}

function instellingen(tabs: readonly InstellingenTabOptie[], pad: string): Uitleg[] {
  return tabs.map(([id, titel]) => ['instelling-' + id, titel, pad + '?tab=' + id, ...stappen[id]])
}

function hoofdstuk(groep: string, regels: Uitleg[]) {
  return regels.map(([id, titel, pad, ...regels]) => ({
    id,
    titel,
    groep,
    pad,
    trefwoorden: regels.join(' '),
    tekst: (
      <>
        <ol className="ps-3">
          {regels.map((regel) => (
            <li className="mb-2" key={regel}>
              {regel}
            </li>
          ))}
        </ol>
        {pad && (
          <Link className="d-print-none" to={pad}>
            Open {titel} →
          </Link>
        )}
      </>
    ),
  }))
}
const inhoud = [
  ...basis.map((item) => ({ ...item, groep: 'Aan de slag', pad: '', trefwoorden: platteTekst(item.tekst) })),
  ...hoofdstuk('Schermen en functies', schermen),
  ...hoofdstuk('Persoonlijke instellingen', instellingen(PERSOONLIJKE_INSTELLINGEN_TABS, '/persoonlijke-instellingen')),
  ...hoofdstuk('Beheer', beheer),
  ...hoofdstuk('Serverinstellingen', instellingen(SERVER_INSTELLINGEN_TABS, '/instellingen')),
  ...hoofdstuk('Plugins', plugins),
]
function metBeeld(item: (typeof inhoud)[number]) {
  const delen = onderdelen[item.id]
  const voorbeeld = voorbeelden[item.id]
  if (!delen && !voorbeeld) return item
  const tekst = delen ? (
    <>
      {delen.map(([beeld, kop, ...regels]) => (
        <div key={beeld} className="doc-deel">
          <h4 className="h5 mt-4">{kop}</h4>
          <Beeld beeld={beeld} kop={kop} />
          <ol className="ps-3">
            {regels.map((regel) => (
              <li className="mb-2" key={regel}>
                {regel}
              </li>
            ))}
          </ol>
        </div>
      ))}
      {item.pad && (
        <Link className="d-print-none" to={item.pad}>
          Open {item.titel} →
        </Link>
      )}
    </>
  ) : (
    <>
      <Beeld beeld={voorbeeld[0]} kop={voorbeeld[1]} />
      {item.tekst}
    </>
  )
  return { ...item, tekst, trefwoorden: platteTekst(tekst) + ' ' + (voorbeeld?.[1] ?? '') }
}
const extraBeelden: Record<string, string[]> = {
  'instelling-verbindingen': ['bandbreedte', 'steekproef'],
  'instelling-downloadmap': ['opruimen'],
  'instelling-wachtwoorden': ['', 'archief'],
}

function verdieping(id: string): Verdieping {
  if (id.startsWith('instelling-')) return keuzes[id.slice(11)]
  if (id.startsWith('plugin-')) return beheerpraktijk[id.slice(7)]
  return praktijk[id] ?? beheerpraktijk[id]
}

const hoofdstukken = inhoud.map(metBeeld).map((item) => {
  const [doel, vraag, antwoord, tweedeVraag, tweedeAntwoord] = verdieping(item.id)
  const tekst = (
    <>
      <p>{doel}</p>
      {item.tekst}
      {[
        [vraag, antwoord],
        [tweedeVraag, tweedeAntwoord],
      ].map(([kop, uitleg], i) => {
        const beeld = extraBeelden[item.id]?.[i]
        return (
          <div key={kop} className="doc-deel">
            <h4 className="h5 mt-4">{kop}</h4>
            {beeld && <Beeld beeld={beeld} kop={kop} />}
            <p>{uitleg}</p>
          </div>
        )
      })}
    </>
  )
  return { ...item, tekst, trefwoorden: [item.trefwoorden, ...verdieping(item.id)].join(' ') }
})
export const onderwerpen = [...hoofdstukken.slice(0, basis.length), ...rondleiding, ...hoofdstukken.slice(basis.length)]
export const groepen = [...new Set(onderwerpen.map((item) => item.groep))]
