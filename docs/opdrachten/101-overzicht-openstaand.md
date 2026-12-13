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

Actuele uitgangspositie: release `pc-v2026.12.13.8` staat op LXC 130; `/api/health` bevestigt die versie en `nzbstreamer` is actief. De GHCR-imageworkflow voor `.13.8` loopt nog. De synthetische VAAPI-encode als servicegebruiker slaagt, maar productie-afspelen van een beschermde HEVC-stream is nog niet bevestigd; daarom blijft 092 open. Meilisearch staat op de NZBstreamer-server uitgeschakeld en Quick Search is niet live gecontroleerd.
