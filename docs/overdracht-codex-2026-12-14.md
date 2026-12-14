# Overdracht aan Codex (14 december 2026)

Gebruiker is Nederlandstalig: antwoord in eenvoudig Nederlands. Lees ook `docs/OVERDRACHT.md` (werkafspraken).
Niet committen: dit bestand, `docs/codereview-2026-12-13.md`, `docs/thema-glass.html` (de repo is openbaar).

## Todo's voor Codex (op volgorde)

- [ ] 1. Alles controleren: `pwsh build.ps1 -Snel` en `cd web; npx tsc -p tsconfig.app.json --noEmit`; fouten oplossen.
- [ ] 2. Na akkoord van de gebruiker: committen, pushen en 2026.12.14.7 uitbrengen.
- [ ] 3. Op de testserver doorklikken: Spot toevoegen, Lokale media, Persoonlijke instellingen (alle tabs), API-sleutels.
- [ ] 4. Zoekprofiel echt bewaren en toepassen ("werkt dit wel?").
- [ ] 5. Vragen wat "Spot toevoegen heeft panel" betekent (inklapknoppen?).
- [ ] 6. Lokale media via ReelReciever testen op de test-Jellyfin, ook van buiten het netwerk.
- [ ] 7. Gebruiker vragen JellyStreamer op de testserver te verwijderen (Plugins → Verwijderen).
- [ ] 8. Plex: PlexStreamer op een echte Plex testen (waar draait Plex? FUSE nodig).
- [ ] 9. Vóór livegang: Proxmox-scripts en Meilisearch nog eens testen.
- [ ] 10. Later: de beheerder kiest welke lokale mappen gedeeld worden; lokale media ook voor andere clients (niet alleen Jellyfin).
- [ ] 11. API-sleutels (`/api-sleutels`) als tab toevoegen aan Persoonlijke instellingen, net als "Mijn pluginvoorkeuren"
  (zelfde aanpak: tabs.ts, TabKeuze.tsx, Inhoud.tsx, teksten.ts); `/api-sleutels` kan daarna doorverwijzen.
- [ ] 12. Rotten Tomatoes-cijfer op kaarten tonen (naast IMDb-cijfer in "Op kaarten tonen", `WeergaveFormulier.tsx`).
  Het cijfer bestaat al server-side voor de detailpagina (`MdbListRatings.cs`, per dag gecachet), maar niet voor de
  kaartenlijst. Dat vraagt: `FilmInfo`/`SpotInfo` uitbreiden met RT-critici(/publiek), en de batch-endpoint
  `/api/spots/info` (`FilminfoRoutes.cs`) per spot ook `MdbListRatings.LeesAsync` laten doen. Let op: dat is een extra
  externe aanroep per kaart in een lijst (tientallen tegelijk) — bekijk rate-limits/kosten van MDBList voordat je dit
  bouwt. Er is geen aparte "plugin" voor MDBList: het is de bestaande MDBList-sleutel onder Serverinstellingen →
  Extra metadata (`CijferSleutel.tsx`, serverinstelling `Geheimen.CijferSleutel`). Voorwaarde van de gebruiker:
  alleen ophalen/tonen als die sleutel ook echt is ingesteld (zelfde controle als `MdbListRatings.LeesAsync` al doet
  met `string.IsNullOrWhiteSpace(sleutel())`); geen aanroep of badge als die ontbreekt. Pas daarna de toggle + badge
  in `WeergaveFormulier.tsx`/`SpotKaart.tsx` toevoegen (zelfde patroon als `velden.imdb`/`info?.waardering`).

Verder staat de lange lijst in `docs/nog-te-doen.md`.

## Uitgebracht

- **Jellyfin-plugin ReelReciever 2026.12.14.4**: gepubliceerd. Repo `D:\Project\NZBRecievers` is schoon en gelijk met GitHub.
- **ReelStreamer 2026.12.14.6** (commit `29c69cb`): gepubliceerd; de testserver werkt zichzelf bij.

## Nog niet gecommit (zit niet in .6)

Een controle die tijdens het wijzigen liep slaagde: 639 servertests, 107 webtests, typecontrole zonder fouten, lint zonder
fouten. Punt 6 kwam er tijdens die controle bij, dus lint heeft die bestanden mogelijk niet gezien: draai alles nog een keer.

1. Lokale media (`src/Plugins/LokaleMedia/pagina.*`): opmaak van de app, zoals Spot toevoegen. Los op schermafdruk bekeken.
2. Spot toevoegen (`formulier.html`): herstelbestanden als keuzelijst (Geen, 5, 10 … 100%, standaard 10);
   NZB-veld ingeklapt onder "Al geüpload? Gebruik een NZB" met uitleg.
3. API-sleutels: tekst is nu "Genereer een sleutel voor de plugins in Jellyfin of Emby, etc."
4. "Mijn pluginvoorkeuren" is een tabblad binnen Persoonlijke instellingen; `/mijn-voorkeuren` stuurt daarheen door.
   Releasekeuze staat er niet meer dubbel in.
5. Het ingebouwde onderdeel "Bibliotheek" is uit de pluginvoorkeuren (`PluginHulp.cs`, `PluginPlatformTests.cs`).
6. Zoekprofielen: keuzelijst voor subcategorieën die met de categorie meeverandert (`SubKeuze.tsx` + test, nieuw);
   categorie "Beeld" heet nu "Films" (de spotlijst filtert daar alleen films).
7. Pluginversies van SpotToevoegen en LokaleMedia opgehoogd.
8. "Usenet-beschikbaarheid controleren" was niet sleepbaar (verkeerde groepering van panelen); nu onderdeel van het
   paneel NewsServer-verbindingen (`VerbindingenFormulier.tsx`/`ServerTabs.tsx`), net als de andere panelen daar.
9. Onderhoud-tab: bestandsgrootte toonde "471 mln. byte" (Intl compacte eenheid in het Nederlands); gebruikt nu de
   bestaande `grootte()`-helper (MB/GB), in `Onderhoud.tsx`.
10. Centrale blacklist (Geblokkeerd-tab): label, URL-veld en knoppen staan nu op één regel, URL-veld schaalt mee
    (`Geblokkeerd.tsx`).

Controle:

    pwsh build.ps1 -Snel
    cd web; npx tsc -p tsconfig.app.json --noEmit     # build.ps1 -Snel doet dit niet

Uitbrengen: `pwsh release.ps1 -Versie 2026.12.14.7 -Publiceer`. Commit, push en release eerst vragen aan de gebruiker.

## Openstaand

- Niets van vandaag is in een browser op de echte server doorgeklikt.
- Zoekprofielen: de gebruiker vroeg "werkt dit wel?". De code (opslaan, toepassen, parameters van de spotlijst) klopt
  op het oog; echt bewaren en toepassen is niet geprobeerd.
- Lokale media via ReelReciever testen op de test-Jellyfin, ook van buiten het netwerk (`docs/nog-te-doen.md`).
- JellyStreamer staat nog geïnstalleerd op de testserver: verwijderen via Plugins → Verwijderen (door de gebruiker).
- Spot toevoegen: de gebruiker schreef "Spot toevoegen heeft panel". De panelen zitten in .6; niet duidelijk of
  in-/uitklapknoppen bedoeld zijn.
- Plex: PlexStreamer is nodig en blijft; alleen films, nooit op een echte Plex getest. De virtuele map bestaat alleen op de
  machine van ReelStreamer (Linux: FUSE).

## Niet doen

- Nooit iets op Usenet plaatsen bij het testen.
- Geheimen niet lezen of loggen.
- De productie-Jellyfin niet aanraken; server herstarten of installeren alleen na akkoord.
