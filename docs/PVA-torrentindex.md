# Plan van aanpak voor de torrentindex

## Doel

Als je in TorznabSearch zoekt, bewaart ReelStreamer de gevonden releases en hun afspeelverwijzingen op de server. Bij een volgende zoekopdracht staan de bekende resultaten direct klaar. Nieuwe resultaten worden toegevoegd en bestaande resultaten bijgewerkt. Een film of serie kan meerdere releases hebben, zoals bij het NZB-overzicht.

De huidige Torznab-zoekpagina haalt resultaten live op. Bij NZB bewaart `SpotIndex` de spots in SQLite, gebruikt FTS5 voor zoeken en bewaart de IMDb- en TMDB-koppelingen in `spot_film`. Dat is het voorbeeld voor de torrentindex.

## 1. Zoekresultaten opslaan en verversen

- Voeg een torrentindex in SQLite toe binnen de ReelStreamer-kern, met een FTS5-index op releasetitel en gekoppelde titel. TorznabSearch blijft de geconfigureerde bronnen bevragen. Bewaar succesvolle resultaten per bron in één transactie.
- Leg per release een intern ID, releasetitel, categorie, publicatiedatum, grootte, seeders, leechers, eerste en laatste waarneming en afspeelverwijzing vast. Bewaar bij dezelfde release de verschillende bronverwijzingen. Gebruik een geldige infohash voor herkenning over bronnen heen en anders het bron-ID plus het resultaat-ID voor herkenning binnen één bron.
- Bewaar de verwijzing als magnetlink of als downloadreferentie bij de bron. Bewaar een stabiele referentie waarmee de server de downloadlink opnieuw kan ophalen als die kan verlopen of een API-sleutel bevat. De browser krijgt het interne release-ID voor details en afspelen. Een gewijzigde of verwijderde bron kan zo ook geen oude downloadlink meer gebruiken.
- Toon lokale resultaten meteen en ververs op de achtergrond bij een nieuwe zoekterm, een verouderde zoekopdracht of handmatig verversen. Bij meerdere gelijktijdige verzoeken kan dezelfde bronzoekopdracht worden gedeeld. Een bronfout blijft zichtbaar terwijl de al opgeslagen resultaten beschikbaar blijven. De eerste versie bouwt de index op met uitgevoerde zoekopdrachten.

## 2. IMDb, TMDB en groepering

- Lees de meegeleverde IMDb- en TMDB-ID's uit Torznab. Gebruik die bij voorkeur voor een exacte koppeling, met controle op film, serie of aflevering. Ontbreken de ID's, hergebruik dan `ReleaseNaam` en de TMDB-zoekfunctie. Accepteer een unieke match op titel en jaar voor films, of op serietitel met voldoende gegevens om de serie eenduidig te bepalen. Bewaar seizoen en aflevering uit de release bij de koppeling.
- Sla de koppeling op met herkomst en status, zoals bevestigd, voorlopig of onbevestigd. Bij meerdere kandidaten blijft de release zelfstandig vindbaar. Maak een handmatige correctie mogelijk en geef die voorrang bij latere verversingen. Groepeer bevestigde releases op dezelfde film of aflevering, ook wanneer dezelfde titel bij NZB voorkomt. Houd bron, formaat, bestandsgrootte en speelactie zichtbaar per release.
- Hergebruik de metadata-cache en bestaande titelgegevens voor poster, achtergrond, titel, jaar, omschrijving, genres, speelduur, cast, trailer en beschikbare cijfers. Verrijk de releases los van de zoekopdracht, per unieke titel of ID. Als TMDB uitstaat of tijdelijk faalt, blijven de opgeslagen torrents zoekbaar en afspeelbaar.

## 3. Kaarten, details en speler

- Laat de kaartwand op `/torznab-search` uit de lokale index lezen. Geef een torrentdetailpagina een vaste URL op basis van het interne ID, zodat opnieuw openen de opgeslagen release toont. Gebruik de bestaande detailopbouw voor poster, gegevensbalk, beschrijving, versies en afspeelknop.
- Laat de afspeelknop de gekozen bronverwijzing via de server oplossen en aan TorrReelStreamer doorgeven. Hergebruik het spelerontwerp van NZB met bestandskeuze en voortgang. Toon de fases metadata ophalen en bufferen en start zodra het gekozen bestand voldoende afspeelbare data heeft.

## 4. Ondertitels

- Maak voor NZB en torrents een gedeelde zoekvraag voor de huidige ondertitelplugin en ingestelde aanbieders, zoals OpenSubtitles en Bazarr. Gebruik de gekoppelde IMDb- of TMDB-ID's, seizoen en aflevering, de gekozen bestandsnaam of releasenaam en taalvoorkeuren. Bereken waar mogelijk de moviehash van het gekozen videobestand zodra de benodigde bytes beschikbaar zijn. Die hash hoort bij het videobestand en is anders dan de torrent-infohash.
- Laat de speler ingebouwde sporen en losse ondertitels uit dezelfde torrent aanbieden zodra ze beschikbaar zijn. Laat gebruikers daarnaast online ondertitels zoeken, kiezen en verversen. Geef voorkeur aan een passende taal, bestandsmatch en release, via de bestaande ondertitelsortering.

## Wanneer het klaar is

1. Dezelfde zoekterm levert na een herstart meteen opgeslagen resultaten op. Een dubbele bronvermelding maakt geen dubbele release aan en een onbereikbare bron wist geen resultaten.
2. Een film met een IMDb- of TMDB-ID krijgt de juiste poster en titelgegevens. Twee films met dezelfde titel uit verschillende jaren en twee afleveringen uit dezelfde serie blijven uit elkaar. Een handmatig gecorrigeerde koppeling blijft behouden.
3. Een opgeslagen detailpagina opent rechtstreeks. Een verlopen downloadlink wordt bij afspelen opnieuw opgehaald via de juiste bron. De browser ontvangt daarbij geen bronsleutels.
4. Een gekozen videobestand speelt af nadat de speler het bufferen heeft getoond. De juiste aflevering en taal zijn terug te vinden bij online ondertitels. Ook een torrent met ingebouwde of losse ondertitels werkt, en de bestaande NZB-speler doorloopt dezelfde regressietests.

## Later

- [ ] Neem opgeslagen torrentreleases op in Quicksearch (Meilisearch), zodat het algemene zoekoverzicht zowel Usenet-spots als torrents vindt. Laat de Torznab-module haar eigen resultaten aanleveren en laat zoekresultaten naar de juiste detailpagina verwijzen.
