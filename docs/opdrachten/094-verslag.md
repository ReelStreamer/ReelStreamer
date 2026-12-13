# Verslag 094 — Instellingen ordenen en JellyStreamer-voorkeur

## Status

Niet afgerond: `pc-v2026.12.13.6` is via de bestaande updater op LXC 130 geïnstalleerd. `/api/health` meldt versie `2026.12.13.6` en de service is actief. De instellingenpagina is nog niet met een beheerder- en gebruikersaccount in de productiebrowser gecontroleerd.

## Gedaan

- De instellingen-tabs zijn gegroepeerd onder “Serverinstellingen” en “Persoonlijk en dit apparaat”. Server-tabs worden voor gebruikersaccounts alleen aan beheerders getoond; een niet-beheerder die rechtstreeks een server-tab opent, komt op de persoonlijke tab terecht.
- De UI gebruikt dezelfde toegangsregel voor het laden van de verbindingsinstellingen. De servermiddleware beschermt de serverroutes; een nieuwe integratietest controleert dat een gewone gebruiker geen toegang krijgt tot de serverinstellingen en een beheerder wel.
- De link naar “Mijn pluginvoorkeuren” gaat naar de bestaande route `/mijn-voorkeuren`.
- Voor JellyStreamer is geen persoonlijke voorkeur toegevoegd. `plugin.json` bevat de bibliotheekmap, NZBstreamer-server, Jellyfin-adres en API-sleutel: gedeelde configuratie van de serverkoppeling. De Jellyfin-acties worden op een individuele spot of NZB gestart en bieden geen zinvolle persoonlijke keuze.

## Controle

- `pwsh -File build.ps1 -Snel`: 505 .NET-tests groen.
- `npm run lint`: 0 fouten; 101 waarschuwingen.
- `npm test`: 75 webtests groen.
- `npm run build`: geslaagd.
- `tabs.test.ts`: 2 tests voor de rolregel en scheiding van de tabgroepen groen.
- API-autorisatietest: viewer krijgt 403 op 15 serverinstellingenroutes; beheerder krijgt 200 op verbindingen.
- Productie: `http://192.168.20.130:8080/api/health` meldt `2026.12.13.5`. `/api/aanmelden/status` meldt dat accounts aanstaan en niemand is aangemeld. De serverinstellingen en de nieuwe tabindeling zijn daardoor niet op productie gecontroleerd. SSH naar LXC 130 heeft geen bekende hostkey; die controle is niet omzeild.

## Nog nodig

Controleer de tabindeling op LXC 130 met een beheerder- en gebruikersaccount. Tot die controle is opdracht 094 open.
