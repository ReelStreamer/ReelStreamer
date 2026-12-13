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
import { ControleFormulier } from './ControleFormulier'
import { BibliotheekFormulier } from './BibliotheekFormulier'
import { DownloadMapForm } from './DownloadMapForm'
import { ServerUpdatesForm } from './ServerUpdatesForm'
import { SabnzbdFormulier } from './SabnzbdFormulier'
import { ProxyFormulier } from './ProxyFormulier'
import { proxiesApi } from '@/api/proxies'

function Verbindingen() {
  const [vraag, bijwerken] = useInstelling(queryKey, () => verbindingenApi.lees())
  return <Laad vraag={vraag} laden="Verbindingen laden…" mislukt="De verbindingsinstellingen konden niet worden geladen.">{(b) => <Formulier bron={b} bijwerken={bijwerken} />}</Laad>
}

function Posters() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'metadata'], api.metadataInstellingen)
  return <Laad vraag={vraag} laden="Posterinstellingen laden…" mislukt="Posterinstellingen konden niet worden geladen.">{(b) => <MetadataFormulier bron={b} bijwerken={bijwerken} />}</Laad>
}

function Controle() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'controle'], api.controleInstellingen)
  return <Laad vraag={vraag} laden="Usenet-controle laden…" mislukt="Usenet-controle kon niet worden geladen.">{(b) => <ControleFormulier bron={b} bijwerken={bijwerken} />}</Laad>
}

function Bibliotheek() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'bibliotheek'], api.bibliotheekInstellingen)
  return <Laad vraag={vraag} laden="Bibliotheekinstellingen laden…" mislukt="Bibliotheekinstellingen konden niet worden geladen.">{(b) => <BibliotheekFormulier bron={b} bijwerken={bijwerken} />}</Laad>
}

function Downloadmap() {
  const [vraag, bijwerken] = useInstelling(['instellingen', 'downloadmap'], api.downloadMap)
  return (
    <>
      <Laad vraag={vraag} laden="Downloadmap laden…" mislukt="De downloadmap kon niet worden geladen.">{() => null}</Laad>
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

export const ServerTabs = {
  verbindingen: Verbindingen, posters: Posters, controle: Controle, bibliotheek: Bibliotheek,
  downloadmap: Downloadmap, updates: Updates, sabnzbd: Sabnzbd, proxy: Proxy,
}
