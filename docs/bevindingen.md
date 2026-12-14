# Bevindingen en prioriteiten ReelStreamer

Bron: `bevindingen.docx`. De opdrachten zijn geordend van noodzakelijk naar bewust buiten scope. De oorspronkelijke Must-have-items staan bovenaan; aanvullende wensen volgen daarna.

## Uitvoeringsstatus

- Documentconversie: afgerond; afbeeldingen zijn opgenomen onder `docs/bevindingen-afbeeldingen/`.
- Afgerond: live voortgang in de downloadwachtrij (WP 6B).
- Aanvullend uitgevoerd: splashscherm met de aangeleverde afbeelding tijdens het laden van de webinterface en wanneer de server niet bereikbaar is.
- Openstaande controles en werkzaamheden voor instellingen/plugins (WP 2), Meilisearch (WP 1), overzichten (WP 3), muziek (WP 4), verbruik (WP 5), performance logging (WP 6C), Spot toevoegen (WP 6A) en video-omzetting staan per werkpakket beschreven. Uitrol en actuele productie-uitkomsten staan in de opdrachten 092–100.
- Per werkpakket wordt hieronder vastgelegd wat is aangepast, welke commit erbij hoort en welke punten nog openstaan.
- Er staan geen expliciete Don’t-items in de bron. Nieuwe ideeën buiten deze scope worden niet als opdracht beschouwd.

## Stand na 13 december (release .14)

Deze stand gaat voor op de "Open"-regels hieronder.

| # | Onderwerp | Stand | Nog open |
|---|---|---|---|
| 1 | Instellingen en plugins | Uitgerold op LXC 130 | Controle met een gewone gebruiker |
| 2 | Meilisearch | Werkt: 648.939 van 648.947 spots; zoeken met tikfout geeft resultaat; aantal zichtbaar in de instellingen | Terugval bij uitval en fuzzy groepering niet getest |
| 3 | Overzichten | Series-overzicht toont elke serie één keer met seizoenen en afleveringen (de eerdere "unieke series" telde afleveringen) | Muziekalbums worden op titel samengevoegd (formaat, bitrate, remaster, releasegroep); tags pas na afspelen bekend, dus niet gebruikt |
| 4 | Muziek en audio omzetten | Gebouwd | DTS en WAV niet in de browser afgespeeld |
| 5 | Verbruik en snelheid | Klaar, met instelbare maximale snelheid voor down- en upload | - |
| 6 | Live downloadvoortgang | Klaar | - |
| 7 | Performance logging | Deels | Overige databasequery's en achtergrondtaken |
| 8 | Spot toevoegen | Plugin gebouwd (bestanden, inpakken, PAR2) | Nog nooit echt iets geplaatst |
| 9 | Splashscherm | Gebouwd | Niet beoordeeld |
| 10 | Video-omzetting | Gecomprimeerde release downloaden, uitpakken en in de browser afspelen werkt (nodig: 7zip-rar) | Geluid en doorspoelen niet bevestigd; GPU-omzetting niet gecontroleerd |

Daarnaast toegevoegd: plugin **Lokale media** met instelbare mappen en eigen soorten, en automatisch opruimen van
downloads (schijfgrens, bewaartijd, bij sluiten van de speler).

## Must — eerst uitvoeren

### 1. Instellingen en plugin-architectuur (WP 2)
- Scheid serverinstellingen, gebruikersvoorkeuren en plugininstellingen.
- Beperk serverinstellingen en serverstatus tot admins; maak clientinstellingen per gebruiker instelbaar.
- Groepeer serverinstellingen voor verbindingen, achtergrondtaken, centrale blacklist, wachtwoorden, TMDB-posters en Usenet-controle.
- Ondersteun server- en clientinstellingen voor plugins: ondertitels, boekenlezer, JellyStreamer, muziek, trailers en wensenlijst.
- Geef schermen een versleepbare indeling en sla de posities automatisch op in een cookie.

**Uitgevoerd:** instellingen-, plugin- en statuspagina’s geven ook bij rechtstreeks openen alleen toegang aan beheerders; API-autorisatie is server-side afgedwongen. Pluginvoorkeuren hebben nu een schema per plugin en worden per account in SQLite opgeslagen en meegenomen in accountback-ups. De pagina “Mijn pluginvoorkeuren” beheert deze keuzes. Boekenlezer (lezen), trailers (tonen), muziek (autoplay) en ondertitels (voorkeurstalen) ondersteunen persoonlijke keuzes; zonder accounts blijven de bestaande browservoorkeur of serverinstelling gelden. Plugininstellingen houden gewone waarden in plugin-JSON en geheimen apart. De instellingenpagina deelt de tabs in serverinstellingen en persoonlijke instellingen in. De zijbalk groepeert nu ook serverinstellingen, persoonlijke instellingen en pluginbeheer; Meilisearch staat onder Serverinstellingen en gewone gebruikers zien alleen persoonlijke instellingen. De geneste menu-indeling, rolfiltering en Meilisearch-tab zijn lokaal getest. Release `pc-v2026.12.13.10` is gepubliceerd en draait op LXC 130; de nieuwe zijbalk is nog niet in een productie-browser met beheerder- en gebruikersaccount gecontroleerd. JellyStreamer heeft geen passende persoonlijke voorkeur: de huidige opties zijn gedeelde serverconfiguratie voor de Jellyfin-koppeling en de acties worden per spot/NZB aangeboden. Deze afweging staat in `docs/opdrachten/094-verslag.md`. Een versleepbare indeling en cookie-opslag bestonden al. **Aanvulling:** Serverinstellingen en Persoonlijke instellingen zijn gesplitst in aparte pagina's, zoals Pluginbeheer. De webbuild en 79 webtests slagen. **Open:** uitrol en controle met beide rollen op LXC 130. **Commits:** `fdf9e38`, `16aaed3`, `b181c39`, `0994e13`, `b83c4d4`.

### 2. Zoeken en samenvoegen met Meilisearch (WP 1)

**Referentiearchitectuur:** [jellyfin-plugin-meilisearch](https://github.com/arnesacnussem/jellyfin-plugin-meilisearch/tree/main). Herbruikbare ideeën: configureerbare URL/API-sleutel en gezondheidsstatus, gebufferde update- en verwijderwachtrijen, een begrensde zoektijd met fallback en herindexering via een tijdelijke index plus atomische swap. De ReelStreamer-integratie moet aansluiten op de eigen SQLite/FTS5-zoeker en pluginarchitectuur.
- Gebruik Meilisearch als optionele zoeklaag voor zoektermen, filters, sortering en fuzzy matching.
- Val bij uitval automatisch terug op de bestaande databasezoekopdracht.
- Importeer bestaande spots bij activatie, indexeer nieuwe headers in batches en verwijder verlopen spots uit de index.
- Gebruik fuzzy matching om verwante releases slimmer te groeperen.

**Uitgevoerd:** optionele Meilisearch-instelling en status in het beheerscherm; URL en indexnaam worden in de serverinstellingen bewaard, de API-sleutel in `secrets.json` en `MEILI_URL`/`MEILI_MASTER_KEY` kunnen beide overschrijven. De instellingenpagina legt installatie via Proxmox Community Scripts, Linux Docker en de automatische Windows-MSI-installatie uit. De MSI downloadt bij de eerste start de officiële Windowsbinary, controleert SHA-256 en bewaart de index in de ReelStreamer-datamap. Meilisearch-LXC 139 is bereikbaar op `192.168.20.139:7700`; de productie-index gebruikt veilige SHA-256-document-ID's en de server gebruikt SQLite als fallback. Een herindexering bouwt een tijdelijke index en wisselt die atomisch om. De Dockerfile bouwt server en webclient zonder pluginpakketten; GHCR-image `2026.12.13.7` is gepubliceerd voor amd64 en arm64.

**Open:** Meilisearch-LXC 139 antwoordt `available`, maar de productie-API voor Meilisearch-instellingen en spots gaf HTTP 401 zonder aangemelde sessie. De actuele instellingen, herindexering, documentaantallen, Quick Search, SQLite-fallback bij uitval en fuzzy-afstemming zijn daarom niet gecontroleerd. De productie-SQLite bevatte eerder 648.866 spots. De Meilisearch-worker liet op 13 december een HTTP-time-out de server stoppen; die fout is in `pc-v2026.12.13.11` hersteld en LXC 130 is weer gezond. De Windows-MSI is gepubliceerd, maar installatie en eerste Meilisearch-download zijn niet op een schone Windows-pc doorlopen. Jaartal-, gegroepeerde en persoonlijke zoekfilters blijven op SQLite; fuzzy groepering is beperkt tot 20 beeld- en muziekspots per syncbatch. Zie `docs/opdrachten/093-verslag.md`.

**Aanvullend uitgevoerd:** in Serverinstellingen kan een gevonden release nu handmatig worden geïnstalleerd; de update vervangt server en webclient samen. De herstartknop voor de installatie-wizard staat alleen nog bij Meenemen. Release `pc-v2026.12.13.4` is gepubliceerd; LXC 130 is handmatig bijgewerkt en `/api/health` meldt versie `2026.12.13.4`. De automatische update-instelling staat uit. De Dockerfile en Compose-configuratie bestaan; de pc-release publiceerde de image nog niet omdat de bestaande workflow alleen andere tags verwerkt. De PC-tag krijgt nu een aparte GHCR-workflow. **Commits:** `84b878a`, `50f6d1b`, `8166f3c`, `57144c3`, `96e5b91`. **Open:** release `.13.5` bouwen en publiceren, Quick Search na herindexering controleren, de publicatie van de Docker-image bevestigen en de MSI-installatie op Windows valideren.

**Updateonderzoek:** het systeemlog van LXC 130 toonde dat een stagingmap onder `/opt/ReelStreamer/Server` meeverhuisde toen de helper de installatiemap verving. De stagingmap staat nu naast de installatiemap. GitHub API-anonlimieten blokkeerden daarna een updatecontrole; de helper verifieert de download nu met `SHA256SUMS`, zonder API-token. De parser accepteert nu ook Windows-CRLF-regelafbrekingen. De lokale health-check is zonder sessie alleen toegankelijk via een loopback-IP; gewone API-verzoeken blijven afgeschermd. LXC 130 draait inmiddels `.13.4` en de health-check bevestigde die versie. **Commits:** `2b93449`, `50f6d1b`, `8166f3c`, `57144c3`, `96e5b91`. **Open:** de komende release en image-publicatie volgen; de productie-indexering van Meilisearch wordt met de aangepaste veilige document-ID's gecontroleerd.

### 3. Overzichten voor alles, series en muziek (WP 3)
- Versnel het Alles-overzicht door efficiënt de eerste 50 resultaten over categorieën op te halen.
- Toon bij series het aantal unieke series naast het totaal aantal spots en voeg een filter “Toon alleen series” toe.
- Groepeer muziekreleases van hetzelfde album over audioformaten heen; onderzoek albumherkenning met tags en fuzzy matching.

**Uitgevoerd:** het Alles-overzicht vraagt standaard de eerste 50 resultaten op; de index gebruikt datum- en categorie-indexen. De Series-telling en de URL-filter “Toon alleen series” zijn geïmplementeerd. Productie-SQLite op LXC 130 bevat 67.730 unieke zichtbare serie-groepen over 96.961 zichtbare spots. Muziekgroepen normaliseren formaten en bitrates uit titels; tests dekken releasetitel-normalisatie.

**Open:** de productie-UI-filter is niet met een ingelogde gebruiker gecontroleerd. TagLib-albumtags worden bij afspelen uitgelezen, maar niet persistent opgeslagen of voor groepering gebruikt. Fuzzy-score moet nog met anonieme voorbeelden uit productiedata worden afgestemd. Zie `docs/opdrachten/095-verslag.md`.

### 4. Muziek afspelen en audio converteren (WP 4)
- Vervang de preview van 30 seconden door volledig afspelen.
- Voeg autoplay toe, standaard ingeschakeld.
- Converteer ongeschikte audioformaten zoals DTS en WAV server-side naar browservriendelijk AAC of Opus.

**Uitgevoerd:** de afspeellijst speelt volledige tracks; autoplay staat standaard aan en is instelbaar. De muziekplugin zet DTS en WAV met ffmpeg om naar Opus. LXC 130 heeft ffmpeg met DTS (`dca`), PCM en AAC-decoders en de Opus-outputfilters.

**Open:** DTS- en WAV-bestanden zijn niet via de muziekplugin in een productie-browser afgespeeld. Zie `docs/opdrachten/096-verslag.md`.

### 5. Verbruik en snelheid tonen (WP 5)
- Toon vóór het instellingenicoon de huidige maximale snelheid en het download- en uploadvolume van vandaag.
- Toon bij aanklikken een pop-up met uitgebreidere statistieken.
- Voeg het totale upload- en downloadverbruik toe aan de serverstatuspagina.

**Uitgevoerd:** de serverstatus had al live snelheid en totalen. De bovenbalk toont nu actuele download- en uploadsnelheid; aanklikken opent een grafiek met de pieksnelheid sinds het laden en de totalen van vandaag. **Open:** ReelStreamer heeft geen ingestelde snelheidslimiet; als “maximale snelheid” een configureerbare limiet betekent, vraagt dat een aparte instelling en snelheidsbegrenzer. **Commit:** `0ee1299`.

![Voorbeeld van snelheid en dataverkeer in de bovenbalk](bevindingen-afbeeldingen/afbeelding-1.png)

![Voorbeeld van een compacte statusweergave](bevindingen-afbeeldingen/afbeelding-2.png)

![Voorbeeld van de uitgebreide statistieken](bevindingen-afbeeldingen/afbeelding-3.png)

## Should — na de Must-items

### 6. Live voortgang in de downloadwachtrij (WP 6B)
Werk de voortgang van actieve downloads live bij op de pagina Gedownload/Wachtrij, zonder de pagina te verversen.

**Uitgevoerd:** de pagina ververst de downloadstatus via React Query elke 2 seconden zolang een download actief is; zonder actieve downloads is de interval 10 seconden. De wachtrij toont fase, percentage en voortgangsbalk. **Open:** de opdracht is al afgedekt door polling; pushupdates via SSE/WebSocket zijn niet nodig voor de gevraagde werking. **Commit:** `1b7d276`.

![Mockup van de downloadwachtrij](bevindingen-afbeeldingen/afbeelding-4.png)

## Could — alleen als er ruimte is

### 7. Performance logging (WP 6C)
Leg trage acties, queries en API-aanroepen vast, inclusief waar mogelijk de oorzaak, zodat knelpunten gericht onderzocht kunnen worden.

**Uitgevoerd:** API-aanroepen die minstens één seconde duren worden als waarschuwing in het persistente serverlogboek opgeslagen, met methode, routetemplate, HTTP-status en duur. Streamroutes en querystrings worden uitgesloten. SQLite-spotzoekopdrachten loggen vanaf 250 ms categorie, pagina en groepsmodus. Meilisearch-zoekacties en indexeringsbatches loggen vanaf één seconde; een volledige herindexering vanaf vijf seconden logt ook het aantal spots. Het bestaande beheerlogboek kan de meldingen filteren en downloaden. **Open:** overige databasequery’s en achtergrondtaken worden nog niet afzonderlijk gemeten. **Commits:** `3846448`, `916ebb0`, `d36dd29`.

**Aanvullend uitgevoerd:** bij serverstart wordt de draaiende versie gelogd. Automatische updates loggen de doelversie, download en controle van het pakket, en het starten van de installatiehelper. Bij fouten worden bestaande foutmeldingen gelogd. **Open:** installatie-uitkomst ná het afsluiten van het serverproces wordt door de updater zelf gelogd. **Commit:** `854e6f2`.

### 8. Plugin voor “Spot toevoegen” (WP 6A)
Maak “Spot toevoegen” een zelfstandige plugin. Toon de knop en pagina alleen wanneer de plugin geïnstalleerd en ingeschakeld is.

**Uitgevoerd:** de ReelStreamer-webclient toont de menuoptie en pagina alleen als de plugin `spottoevoegen` bereikbaar is via de pluginproxy; de pagina laadt de plugininterface in. De Start-bron is `D:\Project\Start-plugin\src\Start\Start\Plugins\spottoevoegen`: een Python/Flask-plugin die Spotnet-artikelen RSA-ondertekent en via NNTP publiceert, met ondersteuning voor NZB/bestanden en ngPost. **Open:** ReelStreamer start native .NET-pluginprocessen en kan deze Python-plugin niet rechtstreeks draaien. De backend, configuratie, dependencies en interface moeten nog naar een ReelStreamer-plugin worden overgezet; de frontend verwacht daarvoor `GET /beschikbaar`, `GET /` en de bijbehorende gebruikersroutes in het manifest. **Commit:** `b7d5c31`.

![Voorbeeld voor de plugin “Spot toevoegen”](bevindingen-afbeeldingen/afbeelding-5.png)

### 9. Splashscherm voor de webinterface

**Uitgevoerd:** de aangeleverde afbeelding verschijnt als schermvullende splash tijdens het laden van de app en bij een onbereikbare server. **Open:** weergave nog niet handmatig in een browser beoordeeld. **Commit:** `3f0e566`.

## 10. GPU-video-omzetting (opdracht 092)

**Status: open; productie-afspelen is niet bevestigd.** Release `pc-v2026.12.13.11` draait op LXC 130; `.13.10` is gepubliceerd als amd64/arm64-GHCR-image en de `.13.11`-imagebuild loopt. De container heeft `/dev/dri`, ffmpeg en ffprobe; de gebruiker `reelstreamer` kan met VAAPI coderen. Synthetische H.264- en HDR-tonemap/VAAPI-encodes slaagden. De scoped MP4-authenticatieregressie is in `.13.7` hersteld; foutafhandeling in `.13.8`; eerste NNTP-verbindingsretry in `.13.9`. De admin-statuskaart en Docker-VAAPI-documentatie staan in `.13.10`; `.13.11` herstelt ook dat een Meilisearch HTTP-time-out de host stopte. De volledige `.13.11`-build slaagde met 512 .NET-tests en 79 webtests; release- en browserrooktests slaagden tot aan de speler, zonder video af te spelen. De beschermde productie-MRL is niet opnieuw afgespeeld; aangemelde Chrome/Edge-controle, doorspoelen, encoderlog tijdens een echte stream en GPU-Dockerdoorgifte zijn ongecontroleerd. Zie `docs/opdrachten/092-verslag.md`.
