# Bitmagnet als torrentbron

[Installeer Bitmagnet](https://bitmagnet.io/setup/installation.html) met PostgreSQL en start de workers voor DHT-crawling en classificatie. Bitmagnet haalt torrentmetadata op om de index te vullen. De eerste zoekresultaten verschijnen zodra de crawler metadata heeft verwerkt. Houd de HTTP-interface bereikbaar binnen het netwerk van ReelStreamer.

1. Open in ReelStreamer **Pluginbeheer → TorznabSearch** en kies bij een vrije bron **Bitmagnet**.
2. Vul het adres in dat de ReelStreamer-server kan bereiken, bijvoorbeeld http://bitmagnet:3333. De API-sleutel is optioneel voor Bitmagnet.
3. Sla op, klik op **Test verbinding** en voer een zoekopdracht uit op de TorznabSearch-pagina.

ReelStreamer gebruikt de Torznab-feed van Bitmagnet en bewaart treffers in zijn bestaande torrentindex. Bitmagnet houdt de DHT-index zelf bij. De eerste verbindingstest kan slagen met nul resultaten, bijvoorbeeld zolang de index nog leeg is.
