// Het paneel met de tabbladen: beschrijving, bestanden, NFO en bij muziek, boeken of series de eigen lijst.
import { api } from '@/api/client'
import type { SpotVolledig } from '@/api/typen'
import { UsenetBeschikbaarheid } from '@/onderdelen/UsenetBeschikbaarheid'
import Paneel from '@/ui/Paneel'
import Afleveringen from './Afleveringen'
import BestandenTab from './BestandenTab'
import Boeken from './Boeken'
import { InhoudTabs, type Tab } from './InhoudTabs'
import Muziek from './Muziek'
import NfoTab from './NfoTab'
import { useNzbBestanden } from './useNzbBestanden'

type Props = { id: string; f: SpotVolledig; titel: string; tabs: Tab[]; tab: string; kies: (tab: string) => void }

export default function InhoudPaneel({ id, f, titel, tabs, tab, kies }: Props) {
  const bestanden = useNzbBestanden(id, tab, f.nzb.length > 0)
  return (
    <Paneel titel="Inhoud" bijschrift={tabs.find((t) => t.sleutel === tab)?.naam} onthoud="nzbs_paneel_inhoud" className="detail-tabkaart">
      <div className="d-flex flex-wrap align-items-end border-bottom">
        <InhoudTabs tabs={tabs} actief={tab} kies={kies} />
        <div className="detail-oud"><UsenetBeschikbaarheid key={id} spotId={id} /></div>
      </div>
      <div className="detail-inhoud border border-top-0 rounded-bottom p-3">
        {tab === 'over' && (
          <p className="detail-tekst mb-0">
            {(f.beschrijving || 'Geen beschrijving.').split(/(https?:\/\/[^\s]+)/g).map((deel, i) =>
              /^https?:\/\//.test(deel) ? <a key={i} href={deel} target="_blank" rel="noopener noreferrer">{deel}</a> : deel)}
          </p>
        )}
        {tab === 'muziek' && <Muziek nzb={bestanden.data} hoes={api.spotAfbeeldingUrl(id)} laden={bestanden.isLoading} mislukt={bestanden.isError} />}
        {tab === 'boeken' && <Boeken nzb={bestanden.data} hoes={api.spotAfbeeldingUrl(id)} laden={bestanden.isLoading} mislukt={bestanden.isError} />}
        {tab === 'afleveringen' && <Afleveringen nzb={bestanden.data} titel={titel} laden={bestanden.isLoading} mislukt={bestanden.isError} />}
        {tab === 'bestanden' && <BestandenTab heeftNzb={f.nzb.length > 0} bestanden={bestanden} />}
        {tab === 'nfo' && <NfoTab id={id} />}
      </div>
    </Paneel>
  )
}
