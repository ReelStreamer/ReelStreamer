# Kritische blik op de code (13-12-2026)

Niet committen of pushen voordat punt 1 en 2 zijn opgelost: dit beschrijft zwakke plekken.

Gelezen: toegangscontrole, aanmelden, pluginproxy, boekenlezer en de bouwstraat.
De rest is met zoekopdrachten nagelopen, niet regel voor regel. Er is niets aangevallen of getest op de draaiende server.

## Wat goed is

- Gewone gebruikers krijgen alleen wat uitdrukkelijk is toegestaan; de rest is 403.
- Wachtwoorden worden in vaste tijd vergeleken, met een blokkade na mislukte pogingen.
- De sessiecookie is HttpOnly en SameSite=Strict.
- EPUB-inhoud van onbekenden draait in een afgeschermd kader zonder scripts.
- Plugins uitpakken controleert op paden buiten de map.
- 600 servertests, 95 webtests, en CI bouwt voor Linux, ARM, Windows en Docker.

## 1. Eerst: veiligheid achter de proxy

De server gebruikt nergens `UseForwardedHeaders`. Achter een proxy die HTTPS afhandelt betekent dat:

- **Blokkade bij aanmelden.** Alle bezoekers hebben het adres van de proxy. Wie jouw gebruikersnaam kent, kan
  met foute wachtwoorden jou buitensluiten (`Routes/AanmeldRoutes.cs`).
- **Cookie zonder `Secure`.** De cookie krijgt `Secure = ctx.Request.IsHttps`, en dat is dan onwaar
  (`Routes/AanmeldRoutes.cs`).

Oplossing: een instelling met vertrouwde proxy-adressen en `UseForwardedHeaders` alleen voor die adressen.
Let op `DevLogin.cs` en `StreamAuthenticatie.cs`: die lezen `X-Forwarded-For` nu zelf en moeten meeveranderen.
Controleer eerst op nzbs.vanburik.info of de cookie echt zonder `Secure` komt; de proxy kan dat aanpassen.

## 2. Veiligheid, kleiner

- De server stuurt geen beveiligingsheaders (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`).
- Streamadressen bevatten `?sleutel=...`. Die komt in proxylogboeken en in speler-bestanden terecht.
- De rechten hangen aan een lange lijst met begin-stukken van adressen (`Routes/ToegangMiddleware.cs`).
  Een nieuwe route onder `/api/spots` of `/api/bibliotheek` is daardoor vanzelf voor iedereen. Beter: per route
  vastleggen wie erbij mag, met een test die elke route naloopt.

## 3. Onderhoudbaarheid

- **Grote bestanden.** Ruim twintig bestanden zijn langer dan 200 regels, met `GebruikersOpslag.cs` (784),
  `Desktop/Program.cs` (744) en `SpotIndex.cs` (740) voorop. `GebruikersOpslag` doet aanmelden, sleutels,
  voorkeuren en meer: splitsen per onderwerp.
- **De grens van 200 regels is te omzeilen.** `WensenOpslag.cs` is 26 regels met stuk voor stuk meer dan 250 tekens;
  `VerbruikOpslag.cs` heeft er 11. Voeg een grens op regellengte toe en een formatter (`dotnet format`, Prettier) in de controle.
- **Ophalen in de webclient.** `api/client.ts` herhaalt ruim 20 keer dezelfde `fetch`; veel schermen halen zelf op.
  Eén hulpfunctie voor headers en foutmeldingen.
- **Datum, grootte en `Icoon`** bestaan in meerdere versies die verschillend tonen.
- **101 lintwaarschuwingen.** Die verbergen nieuwe problemen. Afbouwen met dezelfde pal als bij bestandsgrootte.
- **Restjes van de template.** Tabellen, foutpagina's en pakketten als FullCalendar en jsvectormap lijken ongebruikt.

## 4. Snelheid

- Het hoofdbestand van de webclient is 1,8 MB, plus 500 kB CSS. Restjes verwijderen en zware delen pas laden als ze nodig zijn.
- Bij elk verzoek naar een plugin worden alle `plugin.json`-bestanden van schijf gelezen (`PluginHulp.cs`).
  Bewaren in het geheugen en verversen bij installeren of verwijderen.

## 5. Fouten zichtbaar maken

- `Routes/PlatformMiddleware.cs` slikt elke fout bij het tellen van verbruik in. Schrijf hem minstens in het logboek.
- De meeste andere lege `catch`-blokken vangen bewust één soort fout. Zet er een korte reden bij.

## 6. Testen

- De nieuwe onderdelen van de detailpagina en de plugin-instellingen hebben geen eigen test en zijn nog niet in de browser bekeken.
- Er is geen test die de hele app in een browser doorloopt (aanmelden, zoeken, openen, afspelen).

## Volgorde die ik zou kiezen

1. Proxy-adressen en `Secure`-cookie (klein, grootste winst).
2. Beveiligingsheaders.
3. Formatter en grens op regellengte.
4. Eén `fetch`-hulpfunctie, één `datum` en `grootte`.
5. Restjes van de template weg.
6. `GebruikersOpslag` splitsen en rechten per route.
