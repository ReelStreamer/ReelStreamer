# Opdracht 092 — Video op de GPU omzetten: afmaken en live controleren

## Doel
Video die de browser niet kan afspelen (HEVC, 10-bit H.264) wordt tijdens het kijken op de GPU naar H.264 omgezet. Aanleiding: "Je browser kan dit formaat niet afspelen".

## Werkwijze
- Lees eerst `docs/bevindingen.md` (het genoemde werkpakket) en de code die je raakt; controleer of het punt nog openstaat.
- Kleine wijzigingen, geen nieuwe pakketten zonder noodzaak. Klaar = `pwsh build.ps1 -Snel` groen en `dotnet test tests/ReelStreamer.Tests` groen.
- De eigenaar heeft toestemming gegeven (13-12-2026): na groene tests committen, pushen, een release bouwen en LXC 130 bijwerken. Controleer daarna `/api/health` op de nieuwe versie en dat de functie op de server werkt. Meld wat je op de server hebt gewijzigd.
- Schrijf daarna `092-verslag.md`: wat is gedaan, hoe gecontroleerd, wat niet gelukt is. Werk het werkpakket in `docs/bevindingen.md` bij.
- Meld iets nooit als gedaan zonder controle. Kun je een server niet bereiken, schrijf dan "niet gecontroleerd".

## Volledig af, niet deels
- Elk punt onder "Wat doen" en "Klaar als" moet gebouwd, getest en waar genoemd op de server gecontroleerd zijn.
- Lukt iets niet (geen toegang, ontbrekende hardware), dan is de opdracht **niet klaar**: stop, meld precies wat ontbreekt en wat de eigenaar moet doen. Geen "deels uitgevoerd" in bevindingen.md.

## Wat doen
1. De basis is lokaal gecommit (nog niet gepusht): `Streamen/Videocodering.cs`, `Streamen/Omzetter.cs`, `deploy/lxc/install.sh`, `VideocoderingTests.cs`. Controleer dit eerst. Op de ontwikkel-pc is alleen de ffmpeg-opdracht met `h264_nvenc` geprobeerd, niet de weg via de app.
2. Test in de app op Windows met een HEVC-release: speelt hij in Chrome en Edge, en werkt doorspoelen?
3. LXC 130: controleer of `/dev/dri` of `/dev/nvidia*` in de container staat, installeer zo nodig de stuurprogramma's, en controleer dat gebruiker `reelstreamer` erbij kan. Bestaande installaties draaien `install.sh` niet opnieuw: regel de update via de updater of documenteer de handmatige stappen.
4. HDR (10-bit, `color_transfer` smpte2084 of arib-std-b67): voeg tonemapping toe, anders zijn de kleuren flets.
5. Log één regel per omzetting: broncodec en gekozen encoder, of "geen GPU". Toon dit ook op de serverstatuspagina.
6. Dockerfile.server en compose: documenteer hoe de GPU wordt doorgegeven.

## Klaar als
- Een HEVC-film speelt in de browser op de productieserver en het logboek noemt de GPU-encoder.
- Zonder GPU blijft het gedrag zoals nu.
