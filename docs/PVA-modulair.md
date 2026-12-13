# Plan van aanpak: NZBstreamer modulair

Datum: 13 december 2026. Doel: **elk onderdeel los kunnen aanpassen, zonder de rest te hoeven kennen.**

## 1. Samenvatting

- De basis is goed: plugins draaien als losse programma's en de kern start ze. Een plugin die crasht neemt de server niet mee.
- Het probleem zit in de **kern** en de **web-app**: daar staan veel onderdelen door elkaar in een paar grote bestanden, en ze kennen elkaar en de plugins bij naam.
- Daarom eerst binnen de kern en de web-app **modules** maken, en pas daarna onderdelen naar **plugins** verhuizen.
- Geen grote herbouw in één keer. Elke stap is klein, getest en apart uit te rollen.

## 2. Wat we nu hebben

| Onderdeel | Regels C# (ongeveer) |
|---|---|
| Kern (`NZBstreamer.Core`) | 8.100 |
| Server (`NZBstreamer.Server`) | 5.800 |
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

### 4.1 Drie soorten onderdelen

| Soort | Wanneer | Voorbeelden |
|---|---|---|
| **Klasse** | één taak binnen een module | `SessieOpslag`, `BlokkadeOpslag` |
| **Module** | hoort altijd bij de app, eigen map en eigen registratie | Spots, NNTP, Downloaden, Streamen, Gebruikers |
| **Plugin** | je kunt zonder, of het koppelt met iets van buiten | Ondertitels, Jellyfin, Bibliotheek, SABnzbd |

Regel: **alleen een plugin maken als je het uit moet kunnen zetten.** Een plugin is een apart proces en kost geheugen, een installatiepakket en onderhoud. Verder is een module genoeg.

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

## 5. Stappen

Elke stap eindigt met: tests groen, commit, en waar nodig een korte controle in de app. Gedrag verandert niet, tenzij het er staat.

| Fase | Wat | Omvang | Risico | Klaar als |
|---|---|---|---|---|
| 0 | Demopagina's weg (**gedaan**). Daarna ongebruikte pakketten uit `package.json`: fullcalendar, react-hook-form, yup, react-simple-typewriter, copy-to-clipboard | klein | laag | web bouwt, tests groen |
| 1 | Vangnet: test die waarschuwt bij nieuwe bestanden boven 200 regels, en test dat elke route een toegangsregel heeft | klein | laag | beide tests in `build.ps1` |
| 2 | Web splitsen: `Instellingen.tsx` (één bestand per tabblad), dan `Speler.tsx`, `Plugins.tsx`, detailpagina, installatiewizard | groot | middel | alles onder 200 regels |
| 3 | Web in modules: eigen `api.ts`, routes en menu per module | middel | middel | `client.ts` is opgedeeld |
| 4 | Server in modules: registratie, routes en toegang per module | middel | **hoog** (toegang) | `Program.cs` is een modulelijst; toegangstests groen |
| 5 | Grote klassen splitsen: `GebruikersOpslag`, `SpotIndex`, `DownloadBeheer`, `PluginBeheer`, `MeilisearchZoeker` | groot | middel | alles onder 200 regels |
| 6 | Plugins beschrijven zichzelf (`menu`, `tabbladen`, `levert`); vaste namen eruit | groot | middel | geen pluginnaam meer in kern en web |
| 7 | Bibliotheek als plugin (**punt #37**) en SABnzbd helemaal uit de kern | middel | **hoog** (bestaande `.strm`-bestanden moeten blijven werken) | uit te zetten zonder restjes |
| 8 | Desktop-app en de grote bestanden in plugins (`PlexStreamer`, `Ondertitels`, `Wensenlijst`) | middel | laag | alles onder 200 regels |

**Waarom #37 pas in fase 7:** nu verhuizen betekent dat de bibliotheek daarna nog een keer op de schop gaat zodra `levert` er is. Wil je hem toch eerder, dan kan dat na fase 4.

## 6. Werkafspraken tijdens de ombouw

- Eén fase tegelijk, in kleine commits. Geen nieuwe functies in dezelfde commit als verplaatsen.
- Eerst synchroniseren (`git fetch`), dan werken.
- `web/` is normaal van Codex: per fase afspreken wie het doet, zodat niet twee mensen hetzelfde bestand verbouwen.
- Na fase 2, 4, 6 en 7 een release, zodat fouten niet opstapelen.
- Database en instellingen blijven hetzelfde; bijwerken mag nooit gegevens kosten.

## 7. Nog te beslissen

1. Mag fase 7 (Bibliotheek) wachten tot na fase 6? (Advies: ja.)
2. Wie doet de web-fases 2 en 3: Claude of Codex?
3. Desktop-app: blijft die? Zo niet, dan vervalt een deel van fase 8.
