# Opdracht 092 — GPU-video-omzetting

## Status

Open: de echte productieplayer is nog niet bevestigd als werkend. Release `pc-v2026.12.13.9` draait op LXC 130; healthcheck meldt `2026.12.13.9` en service `nzbstreamer` is actief.

## Gecontroleerd

- `pc-v2026.12.13.9` is met de checksum-verifiërende updater op LXC 130 geïnstalleerd. De updater heeft de healthcheck afgewacht; daarna bevestigden `/api/health` en `systemctl` respectievelijk versie `.13.9` en een actieve service.
- LXC 130 heeft `/dev/dri/card1`, `/dev/dri/renderD128` en `/dev/kfd`; `ffmpeg` en `ffprobe` zijn aanwezig. De gebruiker `nzbstreamer` heeft de groepen `video` en `render`.
- Een synthetische H.264-encode met `h264_vaapi`, uitgevoerd als `nzbstreamer`, eindigde succesvol op LXC 130.
- De `.13.9`-releasebuild slaagde met 510 .NET-tests en 79 webtests. De regressietest controleert dat een ontbrekend eerste segment een nette HTTP 502 oplevert; de webtest controleert terugval van de oorspronkelijke stream naar MP4.
- De server geeft NNTP-, segment- en interne time-outfouten nu als HTTP 502/504 terug. Dit maakt fouten herkenbaar, maar bewijst niet dat de upstreamverbinding of film werkt.
- Een aanvullende fout in de pool is hersteld: time-out tijdens het openen van de eerste verbinding/begroeting krijgt nu één nieuwe poging zolang de HTTP-aanvraag zelf niet is afgebroken. Deze reparatie zit in `.13.9`; nepserver-regressietest en snelle build slagen (510 .NET-tests, 79 webtests).
- Voor de volgende release is een admin-afgeschermde API en statuskaart toegevoegd die de laatst gekozen encoderregel en tijd toont. De autorisatietest en snelle build slagen: 511 .NET-tests en 79 webtests; lint heeft bestaande waarschuwingen maar geen fouten. Ook zijn Docker-VAAPI-doorgifte-instructies toegevoegd aan Docker Compose en README. Compose-configuratievalidatie slaagt.
- De `.13.9`-Dockerworkflow is geslaagd; de GHCR-manifest bevat linux/amd64 en linux/arm64. De Docker-engine op deze ontwikkel-pc draait niet, dus containerstart en GPU-doorgifte zijn niet lokaal getest.
- Op LXC 130 slaagde een synthetische HDR-test met expliciete PQ/BT.2020-bronmetadata door de tonemapfilters en VAAPI-encoder. Dit controleert de filterketen, niet een echte HDR-film.

## Niet gecontroleerd en open

- De eerder door de eigenaar aangeleverde productie-MRL faalde op `.13.7` met HTTP 500; de log wees op een time-out bij `TcpClient.ConnectAsync`. De wijziging naar 502/504 en de retry bij een eerste verbindingsfout zijn op `.13.9` uitgerold, maar dezelfde beschermde filmstream is daarna niet opnieuw afgespeeld.
- Losse TCP/TLS-probes bereikten de newsserveradressen, maar de login met de ingestelde account is niet getest. Een diagnostische helper die de opgeslagen accountgegevens zou gebruiken is door de automatische veiligheidscontrole geweigerd; die controle is niet omzeild.
- Afspelen en doorspoelen van een bekende HEVC-film in Chrome en Edge op productie zijn niet gecontroleerd. HDR-tonemapping is alleen met synthetische bron gecontroleerd; de encoderkeuze tijdens een echte stream ontbreekt.
- De encoderregel is tijdens een echte app-stream nog niet bevestigd. De nieuwe statuskaart is lokaal gebouwd en getest maar nog niet uitgerold; GPU-doorgifte in Docker is gedocumenteerd, niet op een GPU-Dockerhost getest.
- De productievalidatie vereist een ingelogde browsersessie en een bekende HEVC-release waarvan de stream op LXC 130 met de ingestelde newsserveraccount kan worden opgehaald.

## Webplayer-regressie

De MP4-terugval gaf eerder de cookie of scoped videosleutel niet door aan ffprobe/ffmpeg. De interne aanvraag neemt nu sessie of bearer-sleutel en archiefwachtwoord mee. De wijziging is gepubliceerd in `.13.7` en door regressietests gedekt. De aanvullende foutafhandeling is gepubliceerd in `.13.8`, en de retry bij de eerste NNTP-verbindingsfout in `.13.9`. De daadwerkelijke productie-afspeelfout blijft open tot de beschermde stream met een browser is gecontroleerd.
