# Opdracht 099 — Plugin \"Spot toevoegen\" overzetten naar .NET (WP 6A)

## Doel
De plugin draait binnen ReelStreamer. De webclient toont de pagina al als plugin `spottoevoegen` bereikbaar is; de plugin zelf bestaat niet.

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `099-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. Bron (alleen lezen): `D:\\Project\\Start-plugin\\src\\Start\\Start\\Plugins\\spottoevoegen` (Python/Flask: RSA-ondertekenen en plaatsen via NNTP, ngPost).
2. Maak `src/plugins/SpotToevoegen` als native .NET-plugin met `GET /beschikbaar`, `GET /` en de gebruikersroutes in het manifest.
3. Plaatsen op Usenet is onomkeerbaar: alleen na expliciete bevestiging; test tegen een nepserver, nooit tegen de echte.

## Klaar als
- Plugin installeerbaar; knop alleen zichtbaar als hij aanstaat; tests tegen nepserver groen.
