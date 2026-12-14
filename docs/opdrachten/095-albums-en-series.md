# Opdracht 095 — Albumherkenning en serietelling (WP 3)

## Doel
Muziek van hetzelfde album wordt over formaten heen gegroepeerd en de serietelling klopt.

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `095-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. Onderzoek of TagLib-albumtags na het openen van een release kunnen worden bewaard en bij het groeperen gebruikt; titelnormalisatie blijft de terugval.
2. Controleer met productiedata het aantal unieke series en het filter \"Toon alleen series\".
3. Stem normalisatie en fuzzy-score af op echte releases en leg voorbeelden vast als test.

## Klaar als
- Tests met echte (anonieme) releasetitels groen; steekproef in het verslag.
