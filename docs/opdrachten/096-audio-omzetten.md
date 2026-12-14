# Opdracht 096 — Audio-omzetting op de server controleren (WP 4)

## Doel
DTS en WAV spelen op de productieserver.

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `096-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. Controleer ffmpeg op LXC 130 en speel een DTS- en WAV-nummer via de muziekplugin.
2. Herstel wat niet werkt; geef een duidelijke melding als ffmpeg ontbreekt.

## Klaar als
- Beide formaten spelen in de browser op productie.
