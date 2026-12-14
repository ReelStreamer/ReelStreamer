# Opdracht 093 — Meilisearch in productie controleren

## Status

Niet afgerond: de productie-instellingen, indexinhoud en zoekresultaten zijn afgeschermd voor niet-aangemelde verzoeken. De healthcheck van LXC 139 is bereikbaar; voor de overige controles is een beheerder-/browserlogin nodig.

## Gecontroleerd

- Meilisearch-healthcheck vanaf LXC 130 naar `192.168.20.139:7700/health`: `{"status":"available"}`.
- ReelStreamer-release `pc-v2026.12.13.11` draait op LXC 130; `/api/health` via de proxy geeft HTTP 200 met versie `.13.11`. De service is `active`, heeft nul herstarts en het journal meldt geen fouten sinds de uitrol.
- Zonder sessie geven `GET /api/instellingen/meilisearch` en een echte `GET /api/spots?q=matrix...` beide HTTP 401. Er is geen sessie of accountwachtwoord beschikbaar in deze werkcontext; er is geen sleutel gelezen of getoond.
- Een herindexeringstime-out stopte eerder de hele ReelStreamer-host. De foutafhandeling is in `.13.11` aangepast en met een regressietest tegen een trage nepserver gecontroleerd; 512 .NET-tests en 79 webtests slagen.

## Niet gecontroleerd en open

- Of de productieserver Meilisearch via instellingen of omgevingsvariabelen activeert, of een sleutel geldig is, en of de herindexering afrondt.
- Het Meilisearch-documentaantal tegenover SQLite, Quick Search-resultaten, SQLite-fallback bij Meilisearch-uitval en fuzzy groepering met echte resultaten.
- De taak kan pas volledig worden afgerond met een aangemelde beheerdersessie op LXC 130. Geen API-sleutel is opgevraagd of weergegeven.
