// De tabbalk boven de instellingen.
import SleepTabs from '@/components/SleepTabs'
import { useSabIngebouwd } from '@/onderdelen/pluginActies'
import { PERSOONLIJKE_INSTELLINGEN_TABS, SERVER_INSTELLINGEN_TABS, type InstellingenTab } from './tabs'
import { ICONEN } from './tabbladen/teksten'
import styles from './Instellingen.module.css'

const Icoon = ({ naam }: { naam: string }) => <svg className={`sa-icon me-2 ${styles.icoon}`} aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>
const klasse = (actief: boolean) => `nav-link d-flex align-items-center text-body ${actief ? 'active' : ''}`

function tabLink(basis: string, tab: InstellingenTab) {
  return ([id, label]: readonly [InstellingenTab, string]) => (
    <a key={id} data-tab={id} className={klasse(tab === id)} aria-current={tab === id ? 'page' : undefined} href={`#/${basis}?tab=${id}`}>
      <Icoon naam={ICONEN[id]} />{label}
    </a>
  )
}

export default function TabKeuze({ persoonlijk, tab }: { persoonlijk: boolean; tab: InstellingenTab }) {
  // SABnzbd hoort bij de plugin; het oude tabblad blijft alleen voor wie het nog zonder plugin gebruikt.
  const sabIngebouwd = useSabIngebouwd()
  if (persoonlijk) return (
    <section className={styles.tabGroep} aria-labelledby="persoonlijke-instellingen-kop">
      <h3 id="persoonlijke-instellingen-kop">Persoonlijk en dit apparaat</h3>
      <SleepTabs balk="persoonlijk" label="Persoonlijke instellingen">
        {PERSOONLIJKE_INSTELLINGEN_TABS.map(tabLink('persoonlijke-instellingen', tab))}
        <a key="pluginvoorkeuren" data-tab="pluginvoorkeuren" className={klasse(false)} href="#/mijn-voorkeuren"><Icoon naam="user" />Mijn pluginvoorkeuren</a>
      </SleepTabs>
    </section>
  )
  return (
    <section className={styles.tabGroep} aria-labelledby="serverinstellingen-kop">
      <h3 id="serverinstellingen-kop">Serverinstellingen</h3>
      <SleepTabs balk="serverinstellingen" label="Serverinstellingen">
        {SERVER_INSTELLINGEN_TABS.filter(([id]) => id !== 'sabnzbd' || sabIngebouwd || tab === 'sabnzbd').map(tabLink('instellingen', tab))}
      </SleepTabs>
    </section>
  )
}
