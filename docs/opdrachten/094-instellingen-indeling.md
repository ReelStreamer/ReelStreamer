# Opdracht 094 — Instellingen ordenen en JellyStreamer-voorkeur (WP 2)

## Doel
Server- en clientinstellingen zijn duidelijk gegroepeerd.

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `094-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. Groepeer de serverinstellingen: verbindingen, achtergrondtaken, centrale blacklist, wachtwoorden, TMDB-posters, Usenet-controle.
2. Zet persoonlijke (client)instellingen apart van serverinstellingen.
3. Geef de JellyStreamer-plugin een persoonlijke voorkeur via het bestaande schema per plugin, als er een zinvolle is; anders vastleggen waarom niet.

## Klaar als
- Alleen beheerders zien serverinstellingen (server dwingt dit af); tests dekken dat.
