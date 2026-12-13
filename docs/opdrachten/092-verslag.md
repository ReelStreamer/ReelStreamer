# Opdracht 092 — GPU-video-omzetting

## Status

Niet afgerond: de player werkt op productie nog niet betrouwbaar. Release `pc-v2026.12.13.7` is geïnstalleerd; de healthcheck meldt die versie en de service draait.

## Gecontroleerd

- `pc-v2026.12.13.7` is via de bestaande updater geïnstalleerd op LXC 130 vanaf Proxmox-node 97. `/api/health` meldt `2026.12.13.7`; service `nzbstreamer` is actief.
- LXC 130 heeft `/dev/dri/card1`, `/dev/dri/renderD128` en `/dev/kfd`; `/usr/bin/ffmpeg` is aanwezig.
- `nzbstreamer` is lid van de groepen `video` en `render`. Een korte synthetische H.264-encode met `h264_vaapi`, uitgevoerd als `nzbstreamer`, eindigde succesvol.
- De server-ffmpeg bevat `h264_vaapi`, `h264_nvenc`, AAC, DTS (`dca`) en PCM-decoders.
- De complete snelle build voor `.13.7` slaagde: 508 .NET-tests en 79 webtests.
- GHCR-image `.13.7` is gepubliceerd met amd64- en arm64-manifesten.
- De terugvalroute gaf ongevangen NNTP-, segment- en interne time-outfouten als HTTP 500. De routes geven die nu terug als 502/504 met een veilige melding; de regressietest voor een ontbrekend segment en alle 509 .NET-tests slagen. Deze correctie is nog niet gepubliceerd.

## Niet gecontroleerd en open

- De door de eigenaar aangeleverde MRL gaf na uitrol HTTP 500. De serverlog toont een `OperationCanceledException` tijdens `TcpClient.ConnectAsync` naar de newsserver. Losse TCP/TLS-probes als `nzbstreamer` bereikten alle vijf DNS-adressen, maar testen de accountlogin niet. De nieuwe foutafhandeling voorkomt een onduidelijke 500 maar kan de afspeelstoring zelf niet bevestigen of oplossen.
- De automatische veiligheidscontrole heeft een diagnostische helper geweigerd die de opgeslagen NNTP-accountgegevens zou gebruiken om in te loggen. De precieze afspeelfout kan daardoor niet met die account worden nagebootst.
- Afspelen en doorspoelen in Chrome en Edge op LXC 130 zijn niet gecontroleerd.
- HDR-tonemapping en de gekozen encoderregel tijdens een echte app-stream zijn niet gecontroleerd.
- De weergave van de encoderregel op de serverstatuspagina en de GPU-doorgifte-instructies voor Docker zijn niet gecontroleerd.

Voor afronding is een werkende NNTP-login op LXC 130 en een bekend HEVC-release-ID nodig; daarna moet een ingelogde browsercontrole in Chrome of Edge inclusief doorspoelen slagen.

## Webplayer-regressie gevonden

Bij de MP4-terugval werden de cookie of scoped videosleutel van de browseraanvraag niet meegestuurd naar de interne ffprobe/ffmpeg-aanvraag. Daardoor kon de omzetter de beschermde stream niet lezen. De interne aanvraag geeft nu de sessie of bearer-sleutel door en behoudt het archiefwachtwoord. Een integratietest controleert een externe stream met scoped sleutel; een webtest controleert dat de speler eerst de oorspronkelijke stream probeert en na een codec-fout naar MP4 omschakelt.

De authenticatiefout in de ffprobe/ffmpeg-terugval is gebouwd, getest en gepubliceerd in `pc-v2026.12.13.7` (Windows- en Linux-assets); de Docker-image is multi-arch gepubliceerd. De release is op LXC 130 geïnstalleerd, maar de player bleef op de aangeleverde productie-MRL HTTP 500 geven. Een aanvullende lokale foutafhandeling met regressietest voorkomt 500 bij NNTP- en segmentfouten; die correctie moet nog worden gepubliceerd. De afspeelstoring zelf blijft open tot NNTP-login en browser zijn gecontroleerd.
