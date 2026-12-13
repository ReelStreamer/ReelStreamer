# 075 - Verslag: skelet `JellyfinNZBReciever`

## Opgezet

- Aparte repo `D:\Project\NZBRecievers` (lokaal, nog niet op GitHub) met `JellyfinNZBReciever` en later `KodiNZBReciever`.
  NZBstreamer blijft een eigen repo.
- Versie 0.1.0.0 (kaal skelet) staat in `strammermax/jellyfin-plugins`.
- Versie 0.2.0.0 (lokaal): aanmelden bij NZBstreamer, films zoeken met posters, toevoegen als `.strm`.
  Geen serverwijzigingen nodig; de plugin hangt niet van Start af.

## Resultaat

- Release-build zonder waarschuwingen, 3 tests geslaagd (tegen een nagebootste server).
- Niet getest in een draaiende Jellyfin of tegen een echte NZBstreamer.

## Volgende stap

1. 0.2.0.0 installeren in Jellyfin 12.2 en zoeken, toevoegen en afspelen controleren.
2. Daarna overnemen uit de Start-plugin, die vervalt: series, zoekbalk, versiekeuze, intro's en ondertitels.
