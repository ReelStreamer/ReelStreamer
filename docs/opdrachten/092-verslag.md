# Opdracht 092 — GPU-video-omzetting

## Status

Open: de echte productieplayer is nog niet bevestigd als werkend. Release `pc-v2026.12.13.11` draait op LXC 130; de proxy-healthcheck meldt `2026.12.13.11` en service `reelstreamer` is actief.

## Gecontroleerd

- `pc-v2026.12.13.10` is na de release met de checksum-verifiërende updater geïnstalleerd. `/api/health` meldt `.13.10`, `systemctl` meldt `active` en `/dev/dri/renderD128` is leesbaar.
- LXC 130 heeft `/dev/dri/card1`, `/dev/dri/renderD128` en `/dev/kfd`; `ffmpeg` en `ffprobe` zijn aanwezig. De gebruiker `reelstreamer` heeft de groepen `video` en `render`.
- Een synthetische H.264-encode met `h264_vaapi`, uitgevoerd als `reelstreamer`, eindigde succesvol op LXC 130.
- De `.13.9`-releasebuild slaagde met 510 .NET-tests en 79 webtests. De regressietest controleert dat een ontbrekend eerste segment een nette HTTP 502 oplevert; de webtest controleert terugval van de oorspronkelijke stream naar MP4.
- De server geeft NNTP-, segment- en interne time-outfouten nu als HTTP 502/504 terug. Dit maakt fouten herkenbaar, maar bewijst niet dat de upstreamverbinding of film werkt.
- Een aanvullende fout in de pool is hersteld: time-out tijdens het openen van de eerste verbinding/begroeting krijgt nu één nieuwe poging zolang de HTTP-aanvraag zelf niet is afgebroken. Deze reparatie zit in `.13.9`; nepserver-regressietest en snelle build slagen (510 .NET-tests, 79 webtests).
- De `.13.10`-release bevat de admin-afgeschermde API en statuskaart voor de laatst gekozen encoderregel en tijd, plus Docker-VAAPI-doorgifte-instructies in Docker Compose en README. Autorisatie en statusopslag zijn getest; volledige build slaagde met 511 .NET-tests en 79 webtests. De lint meldt bestaande waarschuwingen maar geen fouten. Compose-configuratievalidatie slaagt.
- De nieuwe statusroute op LXC 130 antwoordt 401 zonder aanmeldsessie; de lokale autorisatietest bevestigt 403 voor een viewer en 200 voor een beheerder.
- De `.13.10`-GHCR-manifest is gecontroleerd en bevat linux/amd64 en linux/arm64. De Docker-engine op de ontwikkel-pc draait niet, dus containerstart en GPU-doorgifte zijn niet lokaal getest.
- Op LXC 130 slaagde een synthetische HDR-test met expliciete PQ/BT.2020-bronmetadata door de tonemapfilters en VAAPI-encoder. Dit controleert de filterketen, niet een echte HDR-film.
- Na uitrol van `.13.10` slaagde opnieuw de synthetische H.264-VAAPI-encode als gebruiker `reelstreamer`.
- De releasebrowserrooktest doorliep de eerste wizard, opende een testspot en kwam bij de speler; er werd geen film afgespeeld.
- Release `pc-v2026.12.13.10` bevat de MSI, Windows x64, Linux x64/arm64 en pluginpakketten.

## Niet gecontroleerd en open

- De eerder door de eigenaar aangeleverde productie-MRL faalde op `.13.7` met HTTP 500; de log wees op een time-out bij `TcpClient.ConnectAsync`. De wijziging naar 502/504 en de retry bij een eerste verbindingsfout zijn op `.13.9` uitgerold, maar dezelfde beschermde filmstream is daarna niet opnieuw afgespeeld.
- Losse TCP/TLS-probes bereikten de newsserveradressen, maar de login met de ingestelde account is niet getest. Een diagnostische helper die de opgeslagen accountgegevens zou gebruiken is door de automatische veiligheidscontrole geweigerd; die controle is niet omzeild.
- Afspelen en doorspoelen van een bekende HEVC-film in Chrome en Edge op productie zijn niet gecontroleerd. HDR-tonemapping is alleen met synthetische bron gecontroleerd; de encoderkeuze tijdens een echte stream ontbreekt.
- De encoderregel is tijdens een echte app-stream nog niet bevestigd. De statuskaart staat op productie maar is nog niet met een echte omzetting gevuld; GPU-doorgifte in Docker is gedocumenteerd, niet op een GPU-Dockerhost getest.
- De productievalidatie vereist een ingelogde browsersessie en een bekende HEVC-release waarvan de stream op LXC 130 met de ingestelde newsserveraccount kan worden opgehaald.

## Productiestoring en herstel

- Op 13 december om 05:38 CET stopte de service op LXC 130 met exitcode 0; daardoor gaf de proxy HTTP 502 en weigerde poort 8100 verbindingen. De journal toont dat `MeilisearchZoeker.WachtOpTaakAsync` een `TaskCanceledException` kreeg na de 5-seconden-HTTP-time-out. Die uitzondering viel buiten de foutafhandeling van de achtergrondworker, waardoor .NET `StopHost` uitvoerde.
- De Meilisearch-healthcheck vanaf LXC 130 antwoordt wel met `available`. De tijdelijke time-out in de herindexering mag dus de ReelStreamer-server niet stoppen.
- De worker behandelt `TaskCanceledException` nu als tijdelijke Meilisearch-storing en plant een nieuwe poging; een regressietest simuleert een trage Meilisearch en controleert dat de worker blijft draaien. De snelle build slaagt met 512 .NET-tests en 79 webtests.
- Release `pc-v2026.12.13.11` is gepubliceerd en via de checksum-controlerende LXC-updater uitgerold. De externe proxy en de lokale healthcheck op LXC 130 antwoorden HTTP 200 met versie `.13.11`; systemd meldt `active`, nul herstarts en geen fouten na de uitrol.
- De Docker-workflow voor `.13.11` is geslaagd; het GHCR-manifest is gecontroleerd en bevat `linux/amd64` en `linux/arm64`.
- De releasebrowserrooktest doorloopt de wizard, opent een testspot en bereikt de speler; hij speelt geen film af. **Nog open:** een echte beschermde HEVC-film afspelen en doorspoelen in een aangemelde browser, de encoderregel tijdens die omzetting controleren en de Docker-GPU-doorgifte op een GPU-host testen.

## Webplayer-regressie

De MP4-terugval gaf eerder de cookie of scoped videosleutel niet door aan ffprobe/ffmpeg. De interne aanvraag neemt nu sessie of bearer-sleutel en archiefwachtwoord mee. De wijziging is gepubliceerd in `.13.7` en door regressietests gedekt. De aanvullende foutafhandeling is gepubliceerd in `.13.8`, en de retry bij de eerste NNTP-verbindingsfout in `.13.9`. De daadwerkelijke productie-afspeelfout blijft open tot de beschermde stream met een browser is gecontroleerd.
