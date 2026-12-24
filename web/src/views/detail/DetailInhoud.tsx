// Zet de blokken van de detailpagina in kolommen die je kunt verslepen.
import { vertaalTaal } from '@/taal'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Alert } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import Verplaatsbaar from '@/components/Verplaatsbaar'
import type { SpotVolledig } from '@/api/typen'
import { afspeelbaarMet } from '@/onderdelen/afspeelbaar'
import Paneel from '@/ui/Paneel'
import BlokkeerDialoog from './BlokkeerDialoog'
import CastEnMeer from './CastEnMeer'
import { soort, type Blokkade } from './gedeeld'
import GegevensBalk from './GegevensBalk'
import InhoudPaneel from './InhoudPaneel'
import { leesVolgorde, sorteerTabs } from './InhoudTabs'
import Kop from './Kop'
import PosterBlok from './PosterBlok'
import ReactiesPaneel from './ReactiesPaneel'
import Seizoenen from './Seizoenen'
import Steam from './Steam'
import { inhoudTabs } from './tabs'
import { useBladeren } from './useBladeren'
import { useNzbBestanden } from './useNzbBestanden'
import { useSpotActie } from './useSpotActie'
import { useSpotGegevens } from './useSpotGegevens'

const KOLOMMEN = [
  { naam: 'boven', breedte: { xs: 12 }, standaard: [], className: 'zone' },
  { naam: 'links', breedte: { lg: 4, xxl: 3 }, standaard: ['poster'] },
  { naam: 'rechts', breedte: { lg: 8, xxl: 9 }, standaard: ['seizoenen', 'omschrijving', 'cast', 'meer', 'inhoud', 'reacties'] },
  { naam: 'onder', breedte: { xs: 12 }, standaard: [], className: 'zone zone-onder' },
]

export default function DetailInhoud({ id, f, sluitModal }: { id: string; f: SpotVolledig; sluitModal?: () => void }) {
  const isSerie = soort(f) === 'Series'
  // De categorie en titel kloppen niet altijd (een tijdschrift bij Erotiek, een e-book bij Films): de
  // echte bestandsnamen in de NZB (vaak gewoon .pdf/.cbr, ook zonder RAR) zijn leidend zodra ze er zijn,
  // de titel is alleen een eerste gok terwijl dat nog geladen wordt.
  const bestanden = useNzbBestanden(id, 'boeken', f.nzb.length > 0)
  const titelSoort = afspeelbaarMet([], f.titel)
  const echteSoort = bestanden.data ? afspeelbaarMet(bestanden.data.bestanden.map((b) => b.naam), f.titel) : null
  const isBoek = soort(f) === 'Boeken' || (echteSoort ?? titelSoort) === 'boek'
  const tabs = inhoudTabs(f.categorie, isBoek, isSerie)
  // Het eerste tabblad in de eigen volgorde staat open, tenzij de link er zelf een vraagt (?tab=boeken).
  const [searchParams] = useSearchParams()
  const gevraagdeTab = searchParams.get('tab')
  const [tab, setTab] = useState(() => (gevraagdeTab && tabs.some((t) => t.sleutel === gevraagdeTab)) ? gevraagdeTab : sorteerTabs(tabs, leesVolgorde())[0].sleutel)
  // De echte bestandsnamen komen soms pas later binnen: zodra het gevraagde tabblad dan verschijnt, erheen springen.
  useEffect(() => {
    if (gevraagdeTab && tab !== gevraagdeTab && tabs.some((t) => t.sleutel === gevraagdeTab)) setTab(gevraagdeTab)
  }, [gevraagdeTab, tab, tabs])
  const [blokkade, setBlokkade] = useState<Blokkade | null>(null)
  const gegevens = useSpotGegevens(id)
  const { info, reacties, cijfersTitel } = gegevens
  const omschrijving = cijfersTitel.data?.omschrijving || info?.overzicht
  const actie = useSpotActie(id, f, info)
  const bladeren = useBladeren(id, blokkade !== null, sluitModal)
  const titel = info?.titel ?? f.titel

  return (
    <div className="content-wrapper detail">
      <PageMeta title={titel} />
      <Kop f={f} titel={titel} gegevens={gegevens} bladeren={bladeren} />
      <GegevensBalk id={id} f={f} gegevens={gegevens} actie={actie} isBoek={isBoek} blokkeer={() => setBlokkade({ spotterId: f.spotterId!, poster: f.poster, soort: 'spot' })} />
      {f.categorie === 2 && <Steam id={id} />}

      {actie.isPending && <p role="status">{vertaalTaal('auto.nzb_ophalen_1f379678')}</p>}
      {actie.isError && <Alert variant="danger">{actie.error.message || 'De NZB kon niet worden opgehaald.'}</Alert>}
      {actie.data && <Alert variant="success">{actie.data}</Alert>}

      {/* twee kolommen; elk blok kun je naar boven, beneden of de andere kolom slepen */}
      <Verplaatsbaar
        opslag="nzbs_detail_volgorde"
        kolommen={KOLOMMEN}
        blokken={{
          poster: <PosterBlok id={id} f={f} info={info} actie={actie} />,
          seizoenen: isSerie && <Seizoenen id={id} titel={f.titel} />,
          omschrijving: omschrijving && (
            <Paneel titel="Omschrijving" bijschrift="van TMDB" onthoud="nzbs_paneel_omschrijving">
              <p className="mb-0">{omschrijving}</p>
            </Paneel>
          ),
          cast: f.categorie === 0 && <CastEnMeer id={id} deel="cast" />,
          meer: f.categorie === 0 && <CastEnMeer id={id} deel="meer" />,
          inhoud: <InhoudPaneel id={id} f={f} titel={titel} tabs={tabs} tab={tab} kies={setTab} />,
          reacties: <ReactiesPaneel reacties={reacties} blokkeer={setBlokkade} />,
        }}
      />

      <BlokkeerDialoog id={id} blokkade={blokkade} setBlokkade={setBlokkade} />
    </div>
  )
}
