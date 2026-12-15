// Een tabbalk waarvan je de tabbladen zelf kunt verslepen. Elk kind heeft een data-tab met een vaste naam.
import { Children, useEffect, useRef, useState, type ReactElement } from 'react'
import Sortable from 'sortablejs'
import { zetVolgordeVan } from '@/helpers/volgorde'
import { opTabVolgorde } from './tabVolgorde'

type Tab = ReactElement<{ 'data-tab': string }>

export default function SleepTabs({ balk, label, children }: { balk: string; label: string; children: (Tab | Tab[] | false | undefined)[] }) {
  const lijst = useRef<HTMLElement>(null)
  const [, setVersie] = useState(0)
  const tabs = Children.toArray(children) as Tab[]

  useEffect(() => {
    const sortable = Sortable.create(lijst.current!, {
      draggable: '[data-tab]',
      animation: 150,
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        if (oldIndex === undefined || oldIndex === newIndex) return
        const nieuw = [...from.children].map((el) => (el as HTMLElement).dataset.tab!)
        // Terugzetten, zodat React zelf de volgorde regelt.
        from.removeChild(item)
        from.insertBefore(item, from.children[oldIndex] ?? null)
        zetVolgordeVan(balk, nieuw)
        setVersie((v) => v + 1)
      },
    })
    return () => sortable.destroy()
  }, [balk])

  return (
    <nav ref={lijst} aria-label={label} className="nav nav-tabs" title="Sleep een tabblad om de volgorde te wijzigen">
      {opTabVolgorde(balk, tabs, (t) => t.props['data-tab'])}
    </nav>
  )
}
