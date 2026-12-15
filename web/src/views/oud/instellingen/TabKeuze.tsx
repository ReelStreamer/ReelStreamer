// De tabbalk boven de instellingen.
import { vertaalTaal } from '@/taal'
import SleepTabs from '@/components/SleepTabs'
import type { InstellingenTab, InstellingenTabOptie } from './tabs'
import { ICONEN } from './tabbladen/teksten'
import styles from './Instellingen.module.css'

const Icoon = ({ naam }: { naam: string }) => <svg className={`sa-icon me-2 ${styles.icoon}`} aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>
const klasse = (actief: boolean) => `nav-link d-flex align-items-center text-body ${actief ? 'active' : ''}`

function tabLink(basis: string, tab: InstellingenTab) {
  return ([id, label]: InstellingenTabOptie) => (
    <a key={id} data-tab={id} className={klasse(tab === id)} aria-current={tab === id ? "page" : undefined} href={`#/${basis}?tab=${id}`}>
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
      <h3 id={kopId}>{persoonlijk ? vertaalTaal('auto.persoonlijk_en_dit_apparaat_84150b1b') : vertaalTaal('auto.serverinstellingen_31b2d6e4')}</h3>
      <SleepTabs balk={balk} label={persoonlijk ? vertaalTaal('auto.persoonlijke_instellingen_1f8c5f74') : vertaalTaal('auto.serverinstellingen_31b2d6e4')}>
        {tabs.map(tabLink(basis, tab))}
      </SleepTabs>
    </section>
  )
}
