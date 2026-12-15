// De tabbalk boven de instellingen.
import SleepTabs from '@/components/SleepTabs'
import type { InstellingenTab, InstellingenTabOptie } from './tabs'
import { ICONEN } from './tabbladen/teksten'
import styles from './Instellingen.module.css'

const Icoon = ({ naam }: { naam: string }) => <svg className={`sa-icon me-2 ${styles.icoon}`} aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>
const klasse = (actief: boolean) => `nav-link d-flex align-items-center text-body ${actief ? 'active' : ''}`

function tabLink(basis: string, tab: InstellingenTab) {
  return ([id, label]: InstellingenTabOptie) => (
    <a key={id} data-tab={id} className={klasse(tab === id)} aria-current={tab === id ? 'page' : undefined} href={`#/${basis}?tab=${id}`}>
      <Icoon naam={ICONEN[id]} />{label}
    </a>
  )
}

export default function TabKeuze({ persoonlijk, balk, tabs, tab }: {
  persoonlijk: boolean
  balk: string
  tabs: readonly InstellingenTabOptie[]
  tab: InstellingenTab
}) {
  const basis = persoonlijk ? 'persoonlijke-instellingen' : 'instellingen'
  const kopId = `${basis}-kop`
  return (
    <section className={styles.tabGroep} aria-labelledby={kopId}>
      <h3 id={kopId}>{persoonlijk ? 'Persoonlijk en dit apparaat' : 'Serverinstellingen'}</h3>
      <SleepTabs balk={balk} label={persoonlijk ? 'Persoonlijke instellingen' : 'Serverinstellingen'}>
        {tabs.map(tabLink(basis, tab))}
      </SleepTabs>
    </section>
  )
}
