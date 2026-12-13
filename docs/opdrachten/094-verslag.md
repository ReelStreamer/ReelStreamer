# Verslag 094 — Instellingen ordenen en JellyStreamer-voorkeur

## Status

Niet afgerond: `pc-v2026.12.13.6` staat op LXC 130. De instellingenpagina en nieuwe menugroepen zijn nog niet in de productiebrowser met beheerder- en gebruikersaccounts gecontroleerd.

## Gedaan

- De instellingen-tabs zijn gegroepeerd onder “Serverinstellingen” en “Persoonlijk en dit apparaat”. Server-tabs worden voor gebruikersaccounts alleen aan beheerders getoond; een niet-beheerder die rechtstreeks een server-tab opent, komt op de persoonlijke tab terecht.
- De UI gebruikt dezelfde toegangsregel voor het laden van de verbindingsinstellingen. De servermiddleware beschermt de serverroutes; een nieuwe integratietest controleert dat een gewone gebruiker geen toegang krijgt tot de serverinstellingen en een beheerder wel.
- De link naar “Mijn pluginvoorkeuren” gaat naar de bestaande route `/mijn-voorkeuren`.
- De zijbalk groepeert serverinstellingen, persoonlijke instellingen en pluginbeheer. Meilisearch staat onder Serverinstellingen en pluginbeheer is niet meer een los topniveau-item. Gewone gebruikers zien alleen de persoonlijke groep; beheerders en installaties zonder accounts zien alle groepen.
- Voor JellyStreamer is geen persoonlijke voorkeur toegevoegd. `plugin.json` bevat de bibliotheekmap, NZBstreamer-server, Jellyfin-adres en API-sleutel: gedeelde configuratie van de serverkoppeling. De Jellyfin-acties worden op een individuele spot of NZB gestart en bieden geen zinvolle persoonlijke keuze.

## Controle

- `pwsh -File build.ps1 -Snel`: 508 .NET-tests en 79 webtests groen; lint meldt waarschuwingen maar geen fouten; productiebuild geslaagd.
- Tests controleren de geneste groepen, rolfiltering en het automatisch openen van Meilisearch bij die tab.
- `tabs.test.ts`: 2 tests voor de rolregel en scheiding van de tabgroepen groen.
- API-autorisatietest: viewer krijgt 403 op 15 serverinstellingenroutes; beheerder krijgt 200 op verbindingen.
- Productie: `http://192.168.20.130:8080/api/health` meldt `2026.12.13.6`. De nieuwe zijbalk is nog niet gepubliceerd. De huidige sessie kan node 97/98 niet bereiken via SSH of Proxmox-beheer; de zijbalk is daarom niet op productie gecontroleerd.

## Nog nodig

Publiceer de wijziging en controleer de tabindeling op LXC 130 met een beheerder- en gebruikersaccount. Tot die controle is opdracht 094 open.
