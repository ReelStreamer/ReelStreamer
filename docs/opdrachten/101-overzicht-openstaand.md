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

Actuele uitgangspositie: release `pc-v2026.12.13.11` staat op LXC 130; `/api/health` meldt die versie, `reelstreamer` is actief en heeft na uitrol geen herstarts gehad. De `.13.11`-GHCR-image is gepubliceerd en het manifest bevat `linux/amd64` en `linux/arm64`. Synthetische VAAPI- en HDR-tonemap-encodes als servicegebruiker slagen; productie-afspelen van een beschermde HEVC-stream is niet bevestigd. De Meilisearch-LXC geeft `available`, maar productie-instellingen en spots geven HTTP 401 zonder login; Quick Search is niet live gecontroleerd.
