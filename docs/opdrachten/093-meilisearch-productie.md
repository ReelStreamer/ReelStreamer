# Opdracht 093 — Meilisearch in productie controleren (WP 1)

## Doel
De zoekindex op productie is gevuld en Quick Search gebruikt hem. De fout met document-ID's is in code opgelost (`MaakDocumentId`, release pc-v2026.12.13.5); de vulling is niet gecontroleerd.

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `093-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. Controleer op LXC 130 (Meilisearch op LXC 139, `192.168.20.139:7700`) dat de herindexering zonder fouten afloopt en tel de documenten tegen SQLite. Toon nooit de API-sleutel.
2. Voer een echte Quick Search uit en controleer de terugval op SQLite als Meilisearch uitstaat.
3. Stem de fuzzy groepering af (nu 20 beeld- en muziekspots per batch) met echte data.

## Klaar als
- Aantallen en zoekresultaat staan in het verslag.
