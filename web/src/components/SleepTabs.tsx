// Een tabbalk waarvan je de tabbladen zelf kunt verslepen. Elk kind heeft een data-tab met een vaste naam.
import { vertaalTaal } from '@/taal'
import { Children, useCallback, useRef, type ReactElement } from 'react'
import { leesVolgordeVan, opVolgorde, zetVolgordeVan } from '@/helpers/volgorde'
import useSleepbareTabvolgorde from './useSleepbareTabvolgorde'

type Tab = ReactElement<{ 'data-tab': string }>

export default function SleepTabs({ balk, label, children }: { balk: string; label: string; children: (Tab | Tab[] | false | undefined)[] }) {
  const lijst = useRef<HTMLElement>(null)
  const lees = useCallback(() => leesVolgordeVan(balk), [balk])
  const bewaar = useCallback((sleutels: string[]) => zetVolgordeVan(balk, sleutels), [balk])
  const volgorde = useSleepbareTabvolgorde(lijst, balk, lees, bewaar)
  const tabs = Children.toArray(children) as Tab[]

  return (
    <nav ref={lijst} aria-label={label} className="nav nav-tabs" title={vertaalTaal('auto.sleep_een_tabblad_om_de_volgorde_te_wijzigen_6ce1eaef')}>
      {opVolgorde(tabs, (t) => t.props['data-tab'], volgorde)}
    </nav>
  )
}
