// Tabbladen van een detailpagina: versleepbaar; de volgorde wordt bewaard en het eerste tabblad opent.
import { useEffect, useRef, useState } from 'react'
import { Nav } from 'react-bootstrap'
import Sortable from 'sortablejs'
import { leesVolgordeVan, opVolgorde, zetVolgordeVan } from '@/helpers/volgorde'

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
  const houder = useRef<HTMLDivElement>(null)
  const [volgorde, setVolgorde] = useState(leesVolgorde)

  useEffect(() => {
    const lijst = houder.current?.querySelector<HTMLElement>('.nav')
    if (!lijst) return
    const sortable = Sortable.create(lijst, {
      animation: 150,
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        if (oldIndex === undefined || oldIndex === newIndex) return
        const nieuw = [...from.children].map((el) => (el as HTMLElement).dataset.tab!)
        // Terugzetten, zodat React zelf de volgorde regelt.
        from.removeChild(item)
        from.insertBefore(item, from.children[oldIndex] ?? null)
        bewaar(nieuw)
        setVolgorde(leesVolgorde())
      },
    })
    return () => sortable.destroy()
  }, [])

  return (
    <div ref={houder} className="me-auto">
      <Nav variant="tabs" activeKey={actief} onSelect={(k) => k && kies(k)}>
        {sorteerTabs(tabs, volgorde).map((t) => (
          <Nav.Item key={t.sleutel} data-tab={t.sleutel} title="Sleep om de volgorde te wijzigen">
            <Nav.Link as="button" type="button" eventKey={t.sleutel}>
              <svg className="sa-icon knop-icoon" aria-hidden="true"><use href={`/icons/sprite.svg#${t.icoon}`}></use></svg> {t.naam}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>
    </div>
  )
}
