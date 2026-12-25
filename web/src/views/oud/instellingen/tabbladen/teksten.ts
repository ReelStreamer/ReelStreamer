import { type InstellingenTab } from '../tabs'

export const ICONEN: Record<InstellingenTab, string> = {
  verbindingen: 'server', achtergrond: 'clock', geblokkeerd: 'user-x', release: 'sliders', wachtwoorden: 'key', speler: 'play-circle',
  posters: 'image', downloadmap: 'download', updates: 'refresh-cw', weergave: 'layout', detail: 'file-text', sabnzbd: 'download', meenemen: 'package',
  'api-sleutels': 'key', filters: 'sliders', onderhoud: 'trash-2', wensmeldingen: 'bell', meilisearch: 'search', proxy: 'shield', pluginvoorkeuren: 'user',
  streaming: 'film',
}

// Per tabblad: wat kun je hier, en waarom zou je dat doen.
export const INTRO: Record<InstellingenTab, [wat: string, waarom: string]> = {
  'api-sleutels': ['Hier beheer je de sleutels voor plugins in Jellyfin, Emby en andere clients.', 'Kies voor elke client een eigen sleutel.'],
  pluginvoorkeuren: ['Hier stel je per plugin je eigen keuzes in, bijvoorbeeld welke knoppen je ziet en je ondertiteltalen.', 'Die keuzes gelden alleen voor jouw account.'],
  proxy: ['Hier geef je op welke proxy je vertrouwt.', 'Dat is nodig als een andere computer of je router de HTTPS-verbinding afhandelt.'],
  verbindingen: ['Hier stel je je newsserver in: het adres, je account en het aantal verbindingen. Met de snelheidstest zie je wat je haalt.', 'Zonder newsserver kan ReelStreamer geen spots ophalen, niets downloaden en niets afspelen.'],
  achtergrond: ['Hier bepaal je wat de server zelf doet: hoe vaak nieuwe spots worden opgehaald en wat alvast wordt klaargezet.', 'Vooraf laden maakt het bladeren sneller, maar kost schijfruimte en verbindingen.'],
  geblokkeerd: ['Hier zie je welke spotters je hebt geblokkeerd en kun je ze weer vrijgeven. Je kunt ook een centrale blacklist gebruiken.', 'Zo houd je spam en nepspots uit je overzicht.'],
  release: ['Hier geef je op welke versie je voorkeur heeft: resolutie, codec en maximale grootte.', 'Is een film er in meerdere versies, dan kiest ReelStreamer de versie die bij je scherm en verbinding past.'],
  wachtwoorden: ['Hier staan de wachtwoorden die eerder een archief hebben geopend. Je kunt er zelf ook toevoegen.', 'Sommige releases zijn met een wachtwoord ingepakt; zo hoef je dat niet steeds opnieuw in te typen.'],
  speler: ['Hier stel je in hoe je kijkt, waaronder of ondertitels standaard aan staan en in welke taal.', 'Dan hoef je dat niet bij elke film opnieuw te kiezen.'],
  posters: ['Hier vul je je eigen TMDB-sleutel in en zet je het ophalen van filminfo aan.', 'Daarmee krijg je posters, cijfers, genres, cast en trailers bij films en series.'],
  downloadmap: ['Hier kies je waar ReelStreamer grote downloads en uitgepakte bestanden bewaart.', 'Gebruik bijvoorbeeld een externe schijf om ruimte op de opstartschijf te besparen. De server controleert of hij naar de map kan schrijven.'],
  updates: ['Hier beheers je updates van de server en de bijbehorende webclient.', 'ReelStreamer controleert GitHub-releases; updates kunnen pas automatisch worden toegepast als de server toegang heeft tot de repository.'],
  weergave: ['Hier kies je welke categorieën je ziet, of je kaarten of een lijst wilt en wat er per spot wordt getoond.', 'Zo houd je het overzicht rustig en zie je alleen wat jou interesseert. Dit geldt per apparaat.'],
  detail: ['Kies hoe je een spot opent en welke gegevens je bovenaan ziet.', 'Deze voorkeuren gelden per apparaat.'],
  sabnzbd: ['Hier koppel je een eigen SABnzbd-installatie met het adres en de API-sleutel.', 'Alleen nodig als je downloads door SABnzbd wilt laten doen; ReelStreamer heeft ook een eigen downloader (DDL).'],
  meenemen: ['Hier sla je je instellingen op in een versleuteld bestand en zet je ze weer terug.', 'Handig als reservekopie of bij een verhuizing naar een andere computer.'],
  filters: ['Hier bewaar je persoonlijke zoekcombinaties en pas je ze toe op de spotlijst.', 'Zo kun je met één klik terug naar je vaste zoekfilters.'],
  onderhoud: ['Hier wis je gekozen delen van de spotdatabase of afbeeldingcache.', 'Je ziet eerst hoeveel ruimte en items worden geraakt; accounts en downloads blijven staan.'],
  wensmeldingen: ['Stel optionele e-mail- en Telegrammeldingen voor gevonden wensen in.', 'Deze kanalen staan standaard uit; geheimen worden op de server bewaard.'],
  meilisearch: ['Koppel optioneel een Quicksearch-server voor fuzzy search en typfoutcorrectie.', 'Als Quicksearch uitstaat of niet bereikbaar is, zoekt ReelStreamer verder met SQLite.'],
  streaming: ['Hier beperk je de snelheid en videobitrate waarmee wordt gestreamd en gedownload.', 'Zo voorkom je hapering als meerdere mensen tegelijk kijken of je verbinding beperkt is.'],
}
