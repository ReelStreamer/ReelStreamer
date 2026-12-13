# Opdracht 092 — GPU-video-omzetting

## Status

Niet afgerond. De LXC-hardware en VAAPI-encoder zijn gecontroleerd, maar de video is niet via NZBstreamer in een browser afgespeeld.

## Gecontroleerd

- `pc-v2026.12.13.6` is via de bestaande updater geïnstalleerd op LXC 130 vanaf Proxmox-node 97. `/api/health` meldt `2026.12.13.6`; service `nzbstreamer` is actief.
- LXC 130 heeft `/dev/dri/card1`, `/dev/dri/renderD128` en `/dev/kfd`; `/usr/bin/ffmpeg` is aanwezig.
- `nzbstreamer` is lid van de groepen `video` en `render`. Een korte synthetische H.264-encode met `h264_vaapi`, uitgevoerd als `nzbstreamer`, eindigde succesvol.
- De release-buildtests zijn eerder groen uitgevoerd: 505 .NET-tests; de pre-push-controle van `ff5e0bb` is ook geslaagd.

## Niet gecontroleerd en open

- Een verzoek naar `/api/download` zonder sessie gaf HTTP 401. Zonder ingelogde testaccount en een bekend HEVC-release-ID kon ik de app-stream niet starten.
- Afspelen en doorspoelen in Chrome en Edge op LXC 130 zijn niet gecontroleerd.
- HDR-tonemapping en de gekozen encoderregel tijdens een echte app-stream zijn niet gecontroleerd; er staat geen transcode-regel in de recente serverlog.
- De weergave van die regel op de serverstatuspagina en de GPU-doorgifte-instructies voor Docker zijn niet gecontroleerd.

Voor afronding is een ingelogde browser/testaccount op NZBstreamer nodig, plus een bekend HEVC-release-ID dat op de server kan worden afgespeeld. Deel geen wachtwoord in de repository of het verslag.

## Webplayer-regressie gevonden

Bij de MP4-terugval werden de cookie of scoped videosleutel van de browseraanvraag niet meegestuurd naar de interne ffprobe/ffmpeg-aanvraag. Daardoor kon de omzetter de beschermde stream niet lezen. De interne aanvraag geeft nu de sessie of bearer-sleutel door en behoudt het archiefwachtwoord. Een integratietest controleert een externe stream met scoped sleutel; een webtest controleert dat de speler eerst de oorspronkelijke stream probeert en na een codec-fout naar MP4 omschakelt.

De fout is lokaal gebouwd en getest, maar nog niet op LXC 130 geïnstalleerd of via een browser op productie bevestigd. Vanuit deze sessie zijn node 97 en 98 niet bereikbaar via SSH of Proxmox-beheer; de health-check op LXC 130 meldt nog `2026.12.13.6` en een anonieme streamaanvraag blijft terecht afgeschermd.
