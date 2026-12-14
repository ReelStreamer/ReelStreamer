# Plan van aanpak: ReelStreamer modulair

Datum: 13 december 2026. Doel: **elk onderdeel los kunnen aanpassen, zonder de rest te hoeven kennen.**

## 1. Samenvatting

- De basis is goed: plugins draaien als losse programma's en de kern start ze. Een plugin die crasht neemt de server niet mee.
- Het probleem zit in de **kern** en de **web-app**: daar staan veel onderdelen door elkaar in een paar grote bestanden, en ze kennen elkaar en de plugins bij naam.
- Daarom eerst binnen de kern en de web-app **modules** maken, en pas daarna onderdelen naar **plugins** verhuizen.
- Geen grote herbouw in één keer. Elke stap is klein, getest en apart uit te rollen.

## 2. Wat we nu hebben

| Onderdeel | Regels C# (ongeveer) |
|---|---|
| Kern (`ReelStreamer.Core`) | 8.100 |
| Server (`ReelStreamer.Server`) | 5.800 |
| 12 plugins samen | 3.600 |

In de kern zijn de grootste delen: Spotnet 2.100, RAR 1.300, Plugins 870, Streamen 740, Metadata 700, Downloaden 690, NNTP 650.

De ongebruikte demopagina's van de template zijn al verwijderd (75 bestanden, 11.500 regels).

## 3. Wat modulair werken nu in de weg zit

### 3.1 Te grote bestanden (grens: 200 regels)

| Bestand | Regels | Wat erin door elkaar staat |
|---|---|---|
| `web/.../instellingen/Instellingen.tsx` | 1135 | ongeveer 20 formulieren en alle tabbladen |
| `Server/GebruikersOpslag.cs` | 784 | gebruikers, sessies, sleutels, voorkeuren |
| `Desktop/Program.cs` | 744 | hele desktop-app |
| `Core/Spotnet/SpotIndex.cs` | 734 | opslaan, lezen, reacties, blokkades, opruimen (al deels gesplitst) |
| `web/.../speler/Speler.tsx` | 430 | afspelen, omzetten, downloaden, ondertitels, toetsen |
| `web/.../InstallatieWizard.tsx` | 390 | alle stappen |
| `Core/Downloaden/DownloadBeheer.cs` | 384 | wachtrij, uitpakken, bestanden |
| `Server/MeilisearchZoeker.cs` | 375 | zoeken en indexeren |
| `web/.../detail/index.tsx` | 364 | hele detailpagina |
| `Core/Plugins/PluginBeheer.cs` | 353 | starten, bewaken, installeren |
| `web/.../Plugins.tsx` | 352 | lijst, instellingen, dialogen |

Daarnaast staan er nog ongeveer 20 bestanden tussen de 200 en 350 regels. Sommige bestanden hebben heel lange regels (vooral `Instellingen.tsx`), dus ze zijn groter dan het getal lijkt.

### 3.2 De kern en de web-app kennen plugins bij naam

In meer dan 40 bestanden buiten de plugins staat een pluginnaam vast in de code, onder andere:

- de speler en `api/client.ts` (ondertitels);
- `SabnzbdRoutes.cs` (SABnzbd zit half in de kern);
- menu, detailpagina en downloads (boekenlezer, muziek, lokale media).

Gevolg: een plugin toevoegen of veranderen betekent ook de kern en de web-app aanpassen. **Dit is het belangrijkste punt.**

### 3.3 Eén centrale plek voor alles

- `Program.cs` maakt ruim 30 diensten aan. Elke nieuwe functie komt daar, plus in `ServerJson.cs` en `ToegangMiddleware.cs`.
- De toegangsregels zijn een lijst met paden in de middleware, los van de routes zelf. Een nieuwe route vergeten is een beveiligingsrisico.
- `api/client.ts` is één object met alle serveraanroepen.

## 4. Waar we naartoe willen

### 4.1 De regel (besluit eigenaar, 13 december)

**Alles wat je kunt uitzetten zonder de basis kapot te maken, is een plugin.** Dan kun je het vervangen of verbeteren zonder dat de kern kapot gaat.

| Soort | Wanneer |
|---|---|
| **Kern** | zonder dit werkt de app niet |
| **Plugin** | al het andere |
| **Module** en **klasse** | de indeling binnen de kern en binnen een plugin |

**Voorstel voor de verdeling** (nog na te lopen):

| Blijft kern | Wordt plugin (nu nog in de kern) |
|---|---|
| Gebruikers, aanmelden, toegang | Bibliotheek en automatische bibliotheek (#37) |
| Instellingen en geheimen | SABnzbd (de rest die nog in de kern zit) |
| Newsserver (NNTP), yEnc, NZB | Filminfo en posters (TMDB, cijfers, cast, personen, Steam) |
| Spots ophalen, opslaan en eenvoudig zoeken | Zoeken met Meilisearch |
| Downloaden en uitpakken | Transcoding voor alle clients (ffmpeg), zie 4.1a |
| Rechtstreeks afspelen | Meldingen |
| Pluginplatform | Beschikbaarheidscontrole, centrale blacklist, snelheidstest |
| Basisschermen van de web-app | Verbruik en logboek, opruimen, wachtwoordenboek |

Elke plugin is een eigen proces en kost wat geheugen. Kleine onderdelen die bij elkaar horen komen daarom in één plugin (bijvoorbeeld "Onderhoud": opruimen, verbruik en snelheidstest).

**Vervangbaar betekent: een vaste afspraak.** Per functie leggen we vast welke aanroepen een plugin moet aanbieden, met een versienummer en een test. Elke plugin die daaraan voldoet kan de andere vervangen. Valt een plugin weg of crasht die, dan verdwijnt alleen die functie.

### 4.1a Transcoding geldt voor alle clients

Een browser is maar één client; VLC, Kodi, Jellyfin, Plex, Emby en een tv zijn dat ook. Transcoding hoort daarom niet bij de webspeler, maar is een dienst bij het streamen:

1. De client geeft een **profiel** mee: welke beeld- en geluidsformaten, resolutie en bitrate hij aankan.
2. De kern kijkt wat er in het bestand zit.
3. Past het bij het profiel, dan gaat het bestand ongewijzigd door.
4. Past het niet, dan zet de plugin **Transcoding** alleen om wat nodig is (vaak alleen het geluid).

Zonder de plugin krijgt elke client het originele bestand. Er zijn standaardprofielen per client, en de gebruiker kan er een kiezen. Voor streamen en voor gedownloade of lokale bestanden is het dezelfde dienst.

### 4.2 Hoe een module eruitziet (server)

```
Server/Modules/Meldingen/
  MeldingenModule.cs    registreert diensten, routes, JSON en toegang
  MeldingenRoutes.cs
  MeldingenOpslag.cs
```

`Program.cs` wordt dan een lijst: `.AddModule<Meldingen>()`. De toegang (`gebruiker` of `beheerder`) staat bij de route zelf; wat niets opgeeft is alleen voor de beheerder.

### 4.3 Hoe een module eruitziet (web)

```
web/src/modules/meldingen/
  index.ts       routes en menu-items van deze module
  api.ts         eigen serveraanroepen
  ...schermen en onderdelen
```

Menu en routes worden uit de modules opgebouwd.

### 4.4 Plugins zelf laten vertellen wat ze kunnen

`plugin.json` kent al instellingen, knoppen (`acties`) en gebruikersroutes. Dit breiden we uit:

| Nieuw in `plugin.json` | Vervangt |
|---|---|
| `menu` (naam, icoon, pagina) | vaste menu-items in de web-app |
| `tabbladen` op de detailpagina (bij welke bestanden) | vaste boeken- en muziektabs |
| `levert` (bijvoorbeeld `ondertitels`, `overzicht`, `downloadclient`) | vaste pluginnamen in speler, spotlijst en SABnzbd-routes |

De kern vraagt dan "wie levert ondertitels?" in plaats van "is de plugin `ondertitels` er?".

### 4.5 Bouwstenen voor het scherm (wens eigenaar, 13 december)

De hele web-app gebruikt dezelfde paar onderdelen, uit `web/src/ui/`. Geen eigen varianten per scherm.

| Onderdeel | Waarvoor | Vervangt |
|---|---|---|
| `Paneel` | elk blok: titel, in- en uitklappen, verslepen | losse `Card` en eigen paneelfuncties |
| `PaneelKolommen` | panelen in twee kolommen of onder elkaar, indeling bewaard | eigen rasters met `Row`/`Col` |
| `Laad` | laden, mislukt met "Opnieuw proberen", of tonen | per scherm herhaalde meldingen |
| `SleepTabs` | tabbladen | losse `nav-tabs` |

**Stand:** instellingen staan per tabblad in een eigen bestand op deze bouwstenen. Nog om te zetten: detailpagina, plugins, status, bibliotheek, downloads, wensen, installatiewizard.
De test `BestandsGrootteTests` bewaakt de grens van 200 regels en houdt de werkvoorraad bij.

## 5. Stappen

Elke stap eindigt met: tests groen, commit, en waar nodig een korte controle in de app. Gedrag verandert niet, tenzij het er staat.

| Fase | Wat | Omvang | Risico | Klaar als |
|---|---|---|---|---|
| 0 | Demopagina's weg (**gedaan**). Daarna ongebruikte pakketten uit `package.json`: fullcalendar, react-hook-form, yup, react-simple-typewriter, copy-to-clipboard | klein | laag | web bouwt, tests groen |
| 1 | Vangnet: test op bestanden boven 200 regels, test dat elke route een toegangsregel heeft, en test dat de basis werkt **zonder plugins** | klein | laag | tests in `build.ps1` |
| 2 | Web splitsen: `Instellingen.tsx` (één bestand per tabblad), dan `Speler.tsx`, `Plugins.tsx`, detailpagina, installatiewizard | groot | middel | alles onder 200 regels |
| 3 | Modules in web en server: eigen routes, aanroepen, registratie en toegang per onderdeel | groot | **hoog** (toegang) | `Program.cs` en `client.ts` zijn opgedeeld |
| 4 | Vaste afspraken voor plugins: `plugin.json` krijgt `menu`, `tabbladen` en `levert`; vaste pluginnamen uit kern en web | groot | middel | een plugin toevoegen raakt de kern niet |
| 5 | Onderdelen naar plugins, één per keer: Bibliotheek (**#37**), SABnzbd, filminfo, meldingen, Meilisearch, transcoding, onderhoud | zeer groot | **hoog** (bestaande gegevens en `.strm`-bestanden moeten blijven werken) | elk onderdeel kan uit zonder restjes |
| 6 | Grote klassen splitsen: `GebruikersOpslag`, `SpotIndex`, `DownloadBeheer`, `PluginBeheer`, desktop-app en grote plugins | groot | middel | alles onder 200 regels |

**Bijwerken mag niets kosten:** bij de eerste start na een verhuizing installeert de server de nieuwe plugin zelf en neemt instellingen en gegevens over.

## 6. Werkafspraken tijdens de ombouw

- Eén fase tegelijk, in kleine commits. Geen nieuwe functies in dezelfde commit als verplaatsen.
- Eerst synchroniseren (`git fetch`), dan werken.
- `web/` is normaal van Codex: per fase afspreken wie het doet, zodat niet twee mensen hetzelfde bestand verbouwen.
- Na fase 2, 3, 4 en na elk verhuisd onderdeel in fase 5 een release, zodat fouten niet opstapelen.
- Database en instellingen blijven hetzelfde; bijwerken mag nooit gegevens kosten.

## 7. Nog te beslissen

1. Klopt de verdeling in 4.1? Vooral: moeten downloaden en rechtstreeks afspelen in de kern blijven?
2. Wie doet het web-werk: Claude of Codex?
3. Desktop-app: blijft die? Zo niet, dan vervalt een deel van fase 6.
