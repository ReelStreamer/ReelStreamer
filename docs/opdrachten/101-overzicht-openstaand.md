# Openstaand werk uit bevindingen.md (stand 13-12-2026)

Voer uit in deze volgorde. Elke opdracht staat op zich.

| Opdracht | Onderwerp | Prioriteit |
|---|---|---|
| 092 | Video op de GPU omzetten: afmaken en live controleren | eerst |
| 093 | Meilisearch in productie controleren | Must |
| 094 | Instellingen ordenen, JellyStreamer-voorkeur | Must |
| 095 | Albumherkenning en serietelling | Must |
| 096 | Audio-omzetting op de server controleren | Must |
| 097 | Instelbare maximale snelheid | Must (eigenaar: bevestigen dat dit bedoeld is) |
| 098 | Trage queries en achtergrondtaken meten | Could |
| 099 | Plugin "Spot toevoegen" | Could |
| 100 | Publicatie en handmatige controles | afsluitend |

Actuele uitgangspositie: release `pc-v2026.12.13.9` staat op LXC 130; `/api/health` bevestigt die versie en `nzbstreamer` is actief. De GHCR-imageworkflow voor `.13.9` slaagde en publiceerde amd64- en arm64-images. Synthetische VAAPI- en HDR-tonemap-encodes als servicegebruiker slagen; productie-afspelen van een beschermde HEVC-stream is niet bevestigd. De admin-statuskaart voor de gekozen video-encoder en Docker-VAAPI-documentatie zijn lokaal gebouwd en getest, maar nog niet gepubliceerd. Meilisearch staat op de NZBstreamer-server uitgeschakeld en Quick Search is niet live gecontroleerd.
