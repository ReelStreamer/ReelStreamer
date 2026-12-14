# 075 - Verslag: skelet `JellyfinReelReciever`

## Opgezet

- Aparte repo `D:\Project\ReelRecievers` (privérepo `strammermax/ReelRecievers`) met `JellyfinReelReciever` en later `KodiReelReciever`.
  ReelStreamer blijft een eigen repo.
- Versie 0.1.0.0 (kaal skelet) staat in `strammermax/jellyfin-plugins`.
- Versie 0.2.0.0 (lokaal): aanmelden bij ReelStreamer, films zoeken met posters, toevoegen als `.strm`.
  Geen serverwijzigingen nodig; de plugin hangt niet van Start af.

## Resultaat

- Release-build zonder waarschuwingen, 3 tests geslaagd (tegen een nagebootste server).
- Niet getest in een draaiende Jellyfin of tegen een echte ReelStreamer.

## Volgende stap

1. 0.2.0.0 installeren in Jellyfin 12.2 en zoeken, toevoegen en afspelen controleren.
2. Daarna overnemen uit de Start-plugin, die vervalt: series, zoekbalk, versiekeuze, intro's en ondertitels.

## Stand na 0.4.0.0

- Webplayer van ReelStreamer ingebed op een eigen pagina (https nodig).
- Gecomprimeerde releases: eerst downloaden, daarna wijst de `.strm` naar het gedownloade bestand.
  Ruimt ReelStreamer die download op, dan werkt de `.strm` niet meer.
- 6 tests geslaagd; 0.4.0.0 laadt in de test-Jellyfin (CT 141, Jellyfin 12.4; productie heeft 12.2).
- Gekozen voor het dynamische statusscherm op tv en web: live statusvideo als intro (route A).
  Eerst in CT 141 bewijzen dat de tv een live intro afspeelt.
