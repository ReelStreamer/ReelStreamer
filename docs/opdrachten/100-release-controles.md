# Opdracht 100 — Publicatie en handmatige controles

## Doel
Wat wel gebouwd maar nooit bevestigd is, wordt gecontroleerd.

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `100-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. Controleer met `gh run list` dat de GHCR-image van pc-v2026.12.13.5 is gepubliceerd (liep nog op 13-12-2026).
2. Installeer de MSI op een schone Windows-pc of VM, inclusief de eerste Meilisearch-download (~335 MB).
3. Beoordeel het splashscherm in een browser.
4. Na 092: nieuwe pc-release en update van LXC 130.

## Klaar als
- Elk punt in het verslag als gecontroleerd of niet gecontroleerd.
