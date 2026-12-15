// Per categorie kiezen welke knoppen in de filterbalk staan.
import { vertaalTaal } from '@/taal'
import { Tab, Tabs } from 'react-bootstrap'
import { CATEGORIEEN } from '../../spots/filterState/categorieen'
import { SUBFILTERS, filterGroep } from '../../spots/filters'
import { AanUit, AllesAanUit, DRIE_KOLOMMEN } from './Schakelaars'
import styles from './Instellingen.module.css'

const VOLGORDE = ['Resolutie', 'Taal/ondertitels', 'Genre', 'Formaat', 'Bron', 'Overig']
const onderdelen = (categorie: keyof typeof SUBFILTERS) => {
  // "Overig" heeft elke categorie: daar staan ook de filters voor de nieuwste spots in.
  const aanwezig = new Set(['Overig', ...SUBFILTERS[categorie].map(filterGroep)])
  return [...VOLGORDE.filter(g => aanwezig.has(g)), 'Jaar', 'Beginletter', 'Favorieten', 'Spotters']
}
const SOORTEN = [{ id: 'alles' as const, naam: 'Alles' }, ...CATEGORIEEN]

export function FilterbalkKeuze({ verborgen, wijzig }: { verborgen: string[]; wijzig: (verborgen: string[]) => void }) {
  return (
    <Tabs id="filterbalk-categorie" defaultActiveKey="alles" className="mb-3" mountOnEnter unmountOnExit>
      {SOORTEN.map(soort => {
        const sleutels = onderdelen(soort.id).map(naam => `${soort.id}:${naam}`)
        return (
          <Tab key={soort.id} eventKey={soort.id} title={soort.id === 'erotiek' ? vertaalTaal('auto.ero_e69c94db') : soort.naam}>
            <fieldset className={styles.velden}>
              <legend className="fs-6 fw-500">
                {soort.naam} <AllesAanUit sleutels={sleutels} verborgen={verborgen} wijzig={wijzig} />
              </legend>
              <div style={DRIE_KOLOMMEN}>
                {sleutels.map(sleutel => <AanUit key={sleutel} sleutel={sleutel} naam={sleutel.slice(soort.id.length + 1)} verborgen={verborgen} wijzig={wijzig} />)}
              </div>
            </fieldset>
          </Tab>
        )
      })}
    </Tabs>
  )
}
