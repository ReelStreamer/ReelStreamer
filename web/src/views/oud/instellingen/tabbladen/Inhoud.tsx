// Welk tabblad welke inhoud toont. Elk tabblad haalt alleen zijn eigen gegevens op.
import type { ComponentType } from 'react'
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import Laad from '@/ui/Laad'
import { api } from '@/api/client'
import type { InstellingenTab } from '../tabs'
import { ServerTabs } from './ServerTabs'
import { AchtergrondFormulier } from './AchtergrondFormulier'
import { GeblokkeerdPaneel } from './Geblokkeerd'
import { WachtwoordenPaneel } from './Wachtwoorden'
import { SpelerVoorkeur } from './SpelerVoorkeur'
import { WeergaveInstellingenFormulier } from './WeergaveFormulier'
import DetailFormulier from './DetailFormulier'
import { InstellingenMeenemen } from './Meenemen'
import TakenPaneel from '../TakenPaneel'
import Filterprofielen from '../Filterprofielen'
import Onderhoud from '../Onderhoud'
import WensMeldingen from '../WensMeldingen'
import MeilisearchForm from '../MeilisearchForm'
import { ReleasekeuzeFormulier } from '../ReleasekeuzeFormulier'
import ApiSleutels from '@/views/api-sleutels'
import Pluginvoorkeuren from '@/views/voorkeuren'

/** Gegevens ophalen en na opslaan meteen in de cache zetten. */
export function useInstelling<T>(sleutel: QueryKey, haal: () => Promise<T>) {
  const cache = useQueryClient()
  const vraag = useQuery({ queryKey: sleutel, queryFn: haal, retry: false, refetchOnWindowFocus: false })
  return [vraag, (waarden: T) => { cache.setQueryData(sleutel, waarden) }] as const
}

function Achtergrond() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'achtergrond'], api.achtergrondInstellingen)
  return (
    <>
      <Laad vraag={vraag} laden="Achtergrondinstellingen laden…" mislukt="De achtergrondinstellingen konden niet worden geladen.">
        {(bron) => <AchtergrondFormulier bron={bron} bijwerken={bijwerken} />}
      </Laad>
      <TakenPaneel />
    </>
  )
}

function Geblokkeerd() {
  const [vraag] = useInstelling(['instellingen', 'geblokkeerd'], api.geblokkeerdeSpotters)
  return <Laad vraag={vraag} laden="Geblokkeerde spotters laden…" mislukt="De blokkadelijst kon niet worden geladen.">{(b) => <GeblokkeerdPaneel blokkades={b} />}</Laad>
}

function Release() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'release'], api.releaseVoorkeur)
  return <Laad vraag={vraag} laden="Releasevoorkeur laden…" mislukt="De releasevoorkeur kon niet worden geladen.">{(bron) => <ReleasekeuzeFormulier bron={bron} bijwerken={bijwerken} />}</Laad>
}

export const INHOUD: Record<InstellingenTab, ComponentType> = {
  ...ServerTabs,
  achtergrond: Achtergrond,
  geblokkeerd: Geblokkeerd,
  release: Release,
  wachtwoorden: WachtwoordenPaneel,
  speler: SpelerVoorkeur,
  pluginvoorkeuren: Pluginvoorkeuren,
  'api-sleutels': ApiSleutels,
  weergave: WeergaveInstellingenFormulier,
  detail: DetailFormulier,
  meenemen: InstellingenMeenemen,
  filters: Filterprofielen,
  onderhoud: Onderhoud,
  wensmeldingen: WensMeldingen,
  meilisearch: MeilisearchForm,
}
