// De tabbladen die eerst een serverinstelling ophalen.
import Laad from '@/ui/Laad'
import PaneelKolommen from '@/ui/PaneelKolommen'
import Paneel from '@/ui/Paneel'
import { api } from '@/api/client'
import { verbindingenApi } from '../../../../api/verbindingen'
import OpruimForm from '../OpruimForm'
import { useInstelling } from './Inhoud'
import { queryKey } from './gedeeld'
import { Formulier } from './VerbindingenFormulier'
import { MetadataFormulier } from './MetadataFormulier'
import { CijferSleutel } from './CijferSleutel'
import { ControleFormulier } from './ControleFormulier'
import { DownloadMapForm } from './DownloadMapForm'
import { ServerUpdatesForm } from './ServerUpdatesForm'
import { SabnzbdFormulier } from './SabnzbdFormulier'
import { ProxyFormulier } from './ProxyFormulier'
import { proxiesApi } from '@/api/proxies'
import SnelheidForm from '../SnelheidForm'
import TranscodeForm from '../TranscodeForm'

function Verbindingen() {
  const [vraag, bijwerken] = useInstelling(queryKey, () => verbindingenApi.lees())
  const [controleVraag, controleBijwerken] = useInstelling(['instellingen', 'controle'], api.controleInstellingen)
  return <Laad vraag={vraag} laden="NewsServer laden…" mislukt="De instellingen van de NewsServer konden niet worden geladen.">
    {(b) => <Formulier bron={b} bijwerken={bijwerken} controlePaneel={controleVraag.data && <ControleFormulier bron={controleVraag.data} bijwerken={controleBijwerken} />} />}
  </Laad>
}

function Posters() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'metadata'], api.metadataInstellingen)
  return <Laad vraag={vraag} laden="Metadata-instellingen laden…" mislukt="De metadata-instellingen konden niet worden geladen.">{(b) => <>
    <MetadataFormulier bron={b} bijwerken={bijwerken} />
    {/* pas tonen als de server dit kent */}
    {b.cijferSleutelIngesteld !== undefined && <CijferSleutel bron={b} bijwerken={bijwerken} />}
  </>}</Laad>
}

function Downloadmap() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'downloadmap'], api.downloadMap)
  return (
    <>
      <Laad vraag={vraag} laden="Tijdelijke bestanden laden…" mislukt="De map voor tijdelijke bestanden kon niet worden geladen.">{() => null}</Laad>
      <PaneelKolommen opslag="instellingen-panelen-downloadmap" blokken={{
        ...(vraag.data && { downloadmap: <DownloadMapForm bron={vraag.data} bijwerken={bijwerken} /> }),
        opruimen: <Paneel titel="Automatisch opruimen"><OpruimForm /></Paneel>,
      }} />
    </>
  )
}

function Updates() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'updates'], api.serverUpdates)
  return <Laad vraag={vraag} laden="Update-instellingen laden…" mislukt="Update-instellingen konden niet worden geladen.">{(b) => <ServerUpdatesForm bron={b} bijwerken={bijwerken} />}</Laad>
}

function Sabnzbd() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'sabnzbd'], api.sabnzbdInstellingen)
  return <Laad vraag={vraag} laden="SABnzbd-instellingen laden…" mislukt="SABnzbd-instellingen konden niet worden geladen.">{(b) => <SabnzbdFormulier bron={b} bijwerken={bijwerken} />}</Laad>
}

function Proxy() {
  const [vraag] = useInstelling(['instellingen', 'proxies'], proxiesApi.lees)
  return <Laad vraag={vraag} laden="Proxy-instellingen laden…" mislukt="De proxy-instellingen konden niet worden geladen.">{(b) => <ProxyFormulier bron={b} />}</Laad>
}

function Streaming() {
  return <PaneelKolommen opslag="instellingen-panelen-streaming" blokken={{
    "Snelheidslimiet": <Paneel titel="Snelheidslimiet"><SnelheidForm /></Paneel>,
    "Transcoding": <Paneel titel="Transcoding"><TranscodeForm /></Paneel>,
  }} />
}

export const ServerTabs = {
  verbindingen: Verbindingen, posters: Posters,
  downloadmap: Downloadmap, updates: Updates, sabnzbd: Sabnzbd, proxy: Proxy, streaming: Streaming,
}
