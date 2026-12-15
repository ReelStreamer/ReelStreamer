// Tabbladen van een detailpagina: versleepbaar; de volgorde wordt bewaard en het eerste tabblad opent.
import { vertaalTaal } from '@/taal'
import { useCallback, useRef } from 'react'
import { Nav } from 'react-bootstrap'
import { leesVolgordeVan, opVolgorde, zetVolgordeVan } from '@/helpers/volgorde'
import useSleepbareTabvolgorde from '@/components/useSleepbareTabvolgorde'

export type Tab = { sleutel: string; icoon: string; naam: string }

const PLEK = 'detailtabs'

export const leesVolgorde = () => leesVolgordeVan(PLEK)

export const sorteerTabs = (tabs: Tab[], volgorde: string[]) => opVolgorde(tabs, (t) => t.sleutel, volgorde)

// Tabbladen van andere soorten spots (muziek, boeken) houden hun plek als je hier versleept.
function bewaar(zichtbaar: string[]) {
  const rest = leesVolgorde().filter((sleutel) => !zichtbaar.includes(sleutel))
  zetVolgordeVan(PLEK, [...zichtbaar, ...rest])
}

export function InhoudTabs({ tabs, actief, kies }: { tabs: Tab[]; actief: string; kies: (sleutel: string) => void }) {
  const lijst = useRef<HTMLDivElement>(null)
  const lees = useCallback(leesVolgorde, [])
  const bewaarVolgorde = useCallback(bewaar, [])
  const volgorde = useSleepbareTabvolgorde(lijst, PLEK, lees, bewaarVolgorde)

  return (
    <div className="me-auto">
      <Nav ref={lijst} variant="tabs" activeKey={actief} onSelect={(k) => k && kies(k)}>
        {sorteerTabs(tabs, volgorde).map((t) => (
          <Nav.Item key={t.sleutel} data-tab={t.sleutel} title={vertaalTaal('auto.sleep_om_de_volgorde_te_wijzigen_3d855d23')}>
            <Nav.Link as="button" type="button" eventKey={t.sleutel}>
              <svg className="sa-icon knop-icoon" aria-hidden="true"><use href={`/icons/sprite.svg#${t.icoon}`}></use></svg> {t.naam}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>
    </div>
  )
}
