// De instellingenpagina: titel, tabbalk, uitleg en de inhoud van het gekozen tabblad.
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import Paneel from '@/ui/Paneel'
import { useAanmelding } from '@/onderdelen/aanmelding'
import { INSTELLINGEN_TABS, PERSOONLIJKE_TAB_START, isPersoonlijkeTab, magServerInstellingenTonen } from './tabs'
import { INTRO } from './tabbladen/teksten'
import { INHOUD } from './tabbladen/Inhoud'
import TabKeuze from './TabKeuze'
import WizardKnop from './WizardKnop'
import styles from './Instellingen.module.css'

export function Instellingen({ persoonlijk, gevraagdeTab }: { persoonlijk: boolean; gevraagdeTab: string | null }) {
  const aanmelding = useAanmelding()
  const gezondheid = useQuery({ queryKey: ['gezondheid'], queryFn: api.gezondheid, staleTime: 5 * 60_000, retry: false })
  const gevraagd = INSTELLINGEN_TABS.find(([id]) => id === gevraagdeTab)?.[0]
  const tab = gevraagd && isPersoonlijkeTab(gevraagd) === persoonlijk ? gevraagd : persoonlijk ? PERSOONLIJKE_TAB_START : 'verbindingen'
  const naam = INSTELLINGEN_TABS.find(([id]) => id === tab)![1]
  const Inhoud = INHOUD[tab]
  const mag = persoonlijk || magServerInstellingenTonen(aanmelding.data)

  return (
    <main className={styles.scherm}>
      <Paneel titel={persoonlijk ? 'Persoonlijke instellingen' : 'Serverinstellingen'} bijschrift={naam}>
        <TabKeuze persoonlijk={persoonlijk} tab={tab} />
        <div className="border border-top-0 rounded-bottom p-3">
          <div className={`alert alert-success border-0 border-start border-4 border-success bg-success bg-opacity-10 text-body ${styles.intro}`}>
            <p className="mb-1">{INTRO[tab][0]}</p>
            <p className="mb-0"><strong>Waarom:</strong> {INTRO[tab][1]}</p>
            {gezondheid.data?.versie && <p className="small text-muted mt-2 mb-0">Serverversie: {gezondheid.data.versie}</p>}
            {tab === 'meenemen' && <WizardKnop />}
          </div>
          {mag && <section id={`${tab}-paneel`} aria-label={naam} className={styles.paneel}><Inhoud /></section>}
        </div>
      </Paneel>
    </main>
  )
}
