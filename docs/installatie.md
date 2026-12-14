# ReelStreamer installeren en starten

## Wat je nodig hebt
- **.NET 10 SDK**: om de server te bouwen en te starten.
- **Node.js**: voor de webclient.
- **PowerShell 7** (`pwsh`): voor het startscript.
- **Een Usenet-account**: een newsserver met gebruikersnaam en wachtwoord.

## Hulpprogramma's
ReelStreamer roept een paar programma's van anderen aan, ongewijzigd, als los proces:

| Programma | Waarvoor |
|---|---|
| 7-Zip (`7z.exe`, `7z.dll`) | uitpakken van RAR, 7z en ZIP |
| UnRAR | reserve-uitpakker voor RAR |
| par2 (par2cmdline-turbo) | herstellen met PAR2 |
| par2j64 (MultiPar) | reserve voor PAR2 |
| ffmpeg en ffprobe | omzetten voor de browser en informatie over video |

Deze programma's staan **niet in git**. Zet ze zelf in `tools/`, zie [tools/README.md](../tools/README.md) voor bronnen en licenties.
De server zoekt ze in deze volgorde: `tools/<os>/`, dan `tools/`, dan `PATH`.

Op Linux installeer je ze met de pakketbeheerder:
```sh
sudo apt install 7zip 7zip-rar par2 ffmpeg
```
`7zip-rar` is nodig: zonder dat pakket mislukt het uitpakken van gecomprimeerde RAR-bestanden met
"Unsupported Method" (in de app: "7-Zip code 2"). Op Debian staat het in `non-free`, op Ubuntu in `multiverse`.

De plugin **Lokale media** verplaatst downloads naar je eigen mappen. Draait ReelStreamer als systemd-dienst met
`ProtectSystem=strict`, sta die mappen dan toe in `/etc/systemd/system/reelstreamer.service.d/lokalemedia.conf`:
```ini
[Service]
ReadWritePaths=-/mnt/media/movies -/mnt/media/series -/mnt/media/audio
```
Daarna `systemctl daemon-reload` en `systemctl restart reelstreamer`.

## Starten
```powershell
pwsh start.ps1                 # server en webclient, elk in een eigen venster
pwsh start.ps1 -Alleen server  # alleen de server
pwsh start.ps1 -Alleen web     # alleen de webclient
```
- Server: http://localhost:8100 (de eerste keer bouwen duurt even)
- Webclient: http://localhost:5173

Stoppen: sluit de vensters. De gegevens (instellingen, spots, NZB's, downloads) staan in
`src/ReelStreamer.Server/bin/Release/net10.0/data`.


## Met Docker
Eén image met server, webclient en de hulpprogramma's (7-Zip, par2, ffmpeg):
```sh
docker build -t reelstreamer .
docker run -d --name reelstreamer -p 127.0.0.1:8100:8100 -e TrustLoopbackProxy=true -v reelstreamer-data:/data reelstreamer
```
Open daarna http://localhost:8100. Alle gegevens staan in het volume `/data`. De poort is aan de eigen computer gebonden;
laat hem zo zolang aanmelden uitstaat. De proxy-instelling is alleen bedoeld voor deze localhost-poortbinding.
Na een release staat het image ook op GitHub Packages: `ghcr.io/strammermax/reelstreamer:latest`.

Voor de streamingbibliotheek (Jellyfin/Kodi) koppel je ook een map, bijvoorbeeld `-v /media/nzb:/bibliotheek`,
en vul je in Instellingen → Bibliotheek `/bibliotheek` en het adres van de server in.

## Meilisearch (optioneel)
Zoeken werkt ook zonder. Meilisearch maakt zoeken in veel spots sneller en kost extra geheugen (reken op 4 GB in totaal).

- **Proxmox:** de wizard vraagt erom (of zet `MEILISEARCH=ja`).
- **Linux/LXC met `install.sh`:** beantwoord de vraag met `j`, of geef de optie mee: `sh deploy/lxc/install.sh --meilisearch <map-met-build>`.
  Achteraf toevoegen: `sh deploy/lxc/meilisearch.sh && systemctl restart reelstreamer` (als root).
- **Docker Compose:** zet in een bestand `.env` naast het compose-bestand en start met `docker compose up -d`.
  Kies zelf een lange, willekeurige sleutel (minstens 16 tekens):
  ```
  COMPOSE_PROFILES=meilisearch
  MEILI_URL=http://meilisearch:7700
  MEILI_MASTER_KEY=<eigen sleutel>
  ```
- **Windows:** dit is een keuze in het MSI-installatieprogramma.

## Kant-en-klaar pakket
Bij iedere GitHub-release (tag `pc-v…`) staan Windows- en Linux-pakketten met de server en webclient. Linux-pakketten zijn
beschikbaar voor x64 en arm64; Windows voor x64. De Proxmox-LXC-installer haalt de passende Linux-release automatisch op.
Bij handmatig uitpakken op Linux kan het uitvoerrecht ontbreken; zet dat zo nodig eerst:
```sh
chmod +x ./reelstreamer
./reelstreamer --urls http://0.0.0.0:8100
```
De webclient luistert standaard mee op poort 8100. Zet de hulpprogramma's ernaast in `tools/` of installeer ze (zie hierboven).

## Achter een eigen proxy
Een proxy op dezelfde computer of op het eigen netwerk werkt vanzelf (uit te zetten bij Serverinstellingen → Proxy). Draait de proxy ergens anders, voeg hem dan toe bij
Serverinstellingen → Proxy; de server toont het adres dat hij herkent. Voor Docker en scripts kan het ook:
zet de instelling
`VertrouwdeProxies` op het adres
waarvandaan die proxy verbinding maakt, bijvoorbeeld de omgevingsvariabele `VertrouwdeProxies=192.168.20.1`.
Meerdere adressen of reeksen scheid je met komma's (`10.0.0.0/8,192.168.20.1`). De server neemt dan het adres van de
bezoeker en `https` over uit `X-Forwarded-For` en `X-Forwarded-Proto`. Zonder deze instelling lijken dan alle bezoekers
van de proxy te komen (één gezamenlijke blokkade bij mislukt aanmelden) en krijgt de cookie geen `Secure`.
Zit er nog een dienst vóór de proxy (zoals Cloudflare), neem dan ook diens adresreeksen op.
Vertrouw alleen adressen van je eigen proxy: die mogen het bezoekersadres bepalen.

## Proxmox LXC

Volg de [Proxmox-installatie met Community Scripts](../README.md#proxmox-een-nieuwe-lxc-maken)
om **Server**, **Client** of **Allebei** te kiezen en de poorten in te vullen.
Daarna vraagt **Advanced Install** naar CPU, RAM, schijfgrootte en GPU-doorgifte.
## Eerste keer
1. Open http://localhost:5173 in je browser.
2. Ga naar **Instellingen → Verbindingen**.
3. Vul je newsserver in en klik op **Testen**.

Daarna haalt de server de spots vanzelf op. De eerste keer duurt dat enkele minuten.

## Problemen
- **"Server draait al op poort 8100"** (of webclient op 5173): er draait al een venster. `start.ps1` slaat die dan over.
  Sluit eerst dat venster als je opnieuw wilt starten.
- **ffmpeg ontbreekt**: afspelen van video's die de browser niet direct kan tonen lukt dan niet.
  Zet `ffmpeg` en `ffprobe` in `tools/` (of installeer ze, op Linux met apt).

## Alle instellingen meenemen
`POST /api/instellingen/export` met `{ wachtwoord }` (min. 8 tekens) geeft één versleuteld bestand met alle
serverinstellingen, wachtwoorden en API-sleutels, plugininstellingen en eigen blokkades.
`POST /api/instellingen/import` met `{ wachtwoord, bestand }` (base64) zet ze terug. Weergavevoorkeuren staan in de
browser en zitten er niet in. Plugins zelf (de programma's) installeer je apart.

## Meteen ingericht met een JSON-bestand

Kopieer `inrichting.voorbeeld.json`, vul je gegevens in en geef het mee bij een nieuwe installatie:

    sh deploy/lxc/install.sh --inrichting /root/inrichting.json <map-met-build>

Zonder `install.sh`: zet `inrichting.json` vóór de eerste start in de datamap of naast het programma. De server leest het één keer, wist het daarna en negeert het bij een bestaande installatie. In je eigen kopie (bijvoorbeeld `/root/inrichting.json`) staan wachtwoorden; haal die zelf weg.
