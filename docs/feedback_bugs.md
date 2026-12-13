# Feedback en bugs

Opmerkingen uit het doorlopen van NZBstreamer (vanaf 13 december 2026). Eerst verzamelen, daarna oplossen.

Stand: **open** = nog niet gedaan, **klaar** = opgelost.

| # | Datum | Waar | Wat | Soort | Versie | Stand |
|---|---|---|---|---|---|---|
| 1 | 13-12 | Paars vlak met afspeelknop (scherm nog te bevestigen) | De naam "NZBstreamer" ontbreekt naast het logo | Opmerking | .13 | open |
| 2 | 13-12 | Alle detailpagina's, tabbladen (Afleveringen, Beschrijving, Bestanden in NZB, Ruwe NFO) | Tabbladen kunnen verslepen (links/rechts). De volgorde bewaren; bij openen van de pagina is het eerste tabblad actief | Wens | .13 | klaar, nog niet uitgerold |
| 3 | 13-12 | Nieuwe pagina: persoon (acteur), voorbeeld JustWatch-pagina van James Cromwell | Personenpagina met foto, naam, biografie ("Lees meer") en de films waarin die persoon speelt ("Bekend van", posters). Klik op een film gaat naar de bijbehorende spot; films zonder spot grijs tonen (akkoord) | Wens | .13 | open |
| 4 | 13-12 | Zijbalk, linksonder onder Pluginbeheer | Icoontje (wifi-teken) zonder duidelijke functie. Heeft het geen functie, dan weghalen | Opmerking | .13 | klaar, nog niet uitgerold |
| 5 | 13-12 | Server, na bijwerken via de updater | Service startte niet: "Stale file handle" op `/mnt/media/apps` (map in `ReadWritePaths`); na handmatig starten weer in orde. Een haperende netwerkmap mag de server niet tegenhouden | Bug | .15 | klaar (rechten op /mnt/media) |
| 6 | 13-12 | Alle plugins (todo) | Terugval per plugin: heeft een plugin een fout (bijv. map onbereikbaar), dan toont de plugin een foutmelding en draait de server gewoon door | Wens | .15 | open |
| 7 | 13-12 | Melding "Serverherstart aangekondigd" (`web/src/App.tsx`) | Melding blijft terugkomen of staan, ook als de update klaar is. Moet vanzelf verdwijnen zodra de server op de nieuwe versie draait | Bug | .15 | klaar, nog niet uitgerold |
| 8 | 13-12 | Lokale media op LXC 130 | Schrijfrechten op `/mnt/media` tijdelijk uit (nodig om de server te starten, zie #5; kopie in `/root/lokalemedia.conf.uit`). Verplaatsen naar lokale media werkt nu niet | Bug | .15 | klaar |
| 9 | 13-12 | Overzicht "Alle spots" | Laadt nog langzaam. Haal per categorie alleen de eerste 50 op, niet meer | Bug (snelheid) | .15 | klaar, nog niet uitgerold |
| 10 | 13-12 | Series, schakelaar "Alleen series (elke serie één keer)" | Hoort op dezelfde regel als de andere filters (naast Samenvoegen). Aan = gewoon filter: werkt samen met de andere filters en toont resultaten in hetzelfde overzicht | Bug | .15 | klaar, nog niet uitgerold |
| 11 | 13-12 | Alle overzichten | Eis: binnen 1 seconde zichtbaar; afbeeldingen mogen iets later komen (hoort bij #9) | Eis (snelheid) | .15 | klaar, nog niet uitgerold |
| 12 | 13-12 | Overzichten, na het ophalen van nieuwe spots | Idee voor #9/#11: per categorie het resultaat (eerste 50) klaarzetten in een cache, opnieuw opbouwen zodra er nieuwe spots zijn | Wens (snelheid) | .15 | klaar, nog niet uitgerold |
| 13 | 13-12 | Films, filter Resolutie "2160p / 4K" | Filteren geeft maar 2 resultaten ("2 van 50 geladen spots"). Vermoedelijk filtert het scherm alleen de 50 geladen spots; het filter moet over alle spots zoeken en dan 50 treffers tonen | Bug | .15 | klaar, nog niet uitgerold |
| 14 | 13-12 | Overzichten, knop "Meer laden" | Knop weghalen; automatisch de volgende spots bijladen als je bij het einde komt. Eventueel als instelling per gebruiker (automatisch bijladen of knop) | Wens | .15 | klaar, nog niet uitgerold |
| 15 | 13-12 | Wachtscherm met trailer (speler) | Trailer is nu veel te groot (vult het scherm, loopt onderaan door). Terugzetten zoals begin van de ochtend van 13-12, dus vóór de vergroting in commit `2b43005`. Gewenste opmaak (screenshots): poster links, titel en "Wordt voorbereid…" rechts, de trailer in die opmaak, met daaronder de voortgang (Downloaden, Repareren, Uitpakken met balk, GB, MB/s en resttijd, Afspelen) | Bug | .15 | klaar, nog niet uitgerold |
| 16 | 13-12 | Wachtscherm, titel boven de trailer | Titel toont de bestandsnaam (`….part001.rar`) in plaats van de filmnaam | Opmerking (gezien op screenshot) | .15 | klaar, nog niet uitgerold |
| 17 | 13-12 | Detailpagina, knoppenrij (Afspelen, In bibliotheek, NZB, + Jellyfin, DDL, Trailer) | "??" — nog toe te lichten wat hier niet klopt | Vraag | .15 | open |
| 18 | 13-12 | Detailpagina, knop "In bibliotheek" | Onduidelijk: lijkt een status, maar is de knop om toe te voegen. Voorstel: "Aan bibliotheek toevoegen", en "In bibliotheek ✓" als hij erin staat. Idee gebruiker: "Favoriet". Let op: de ster "Bewaard" doet dat al; keuze nog open | Opmerking | .15 | open |
| 19 | 13-12 | Knop "+ Jellyfin" (plugin JellyStreamer) | Per gebruiker aan en uit kunnen zetten | Wens | .15 | klaar, nog niet uitgerold |
| 20 | 13-12 | Refactor: Favoriet (ster, "Bewaard"), "In bibliotheek" en "+ Jellyfin" | Samen opnieuw ontwerpen zodat in één keer duidelijk is wat elke knop doet. Nu: ster = eigen lijstje; bibliotheek en Jellyfin zetten allebei een snelkoppeling in een map (voor Kodi e.d. resp. Jellyfin). Eerst een voorstel ter akkoord (raakt #17, #18, #19). **Richting akkoord:** ☆ "Favoriet" (alleen voor jezelf) + één knop "Naar mediaspeler" (keuze Jellyfin of Kodi; alleen ingestelde spelers, anders geen knop). "Naar mediaspeler" is een uitklapmenu met alle actieve spelers: Jellyfin, Plex, Emby, Kodi enz. | Wens (ontwerp) | .15 | open |
| 21 | 13-12 | Trailer-plugin, instelling "Bioscooptrailers tonen" | Is een persoonlijke instelling: hoort onder "Mijn pluginvoorkeuren", niet bij de plugininstellingen | Opmerking | .15 | klaar, nog niet uitgerold |
| 22 | 13-12 | Ondertitels-plugin, instellingen (OpenSubtitles, Subdl, SubSource, Bazarr) | Verbindingen kunnen testen: per bron een knop "Test verbinding" met duidelijk resultaat | Wens | .15 | open |
| 23 | 13-12 | Ondertitels-plugin, bronnen | Elke bron aan/uit kunnen zetten en kunnen verslepen; de volgorde bepaalt de prioriteit (boven = 1). Vervangt het tekstveld "Volgorde van de bronnen". Zoeken om de beurt: niet gevonden bij prio 1, dan prio 2, enz.; zodra gevonden niet verder zoeken | Wens | .15 | open |
| 24 | 13-12 | Ondertitels | Alle ondertitels bij de film opslaan (bewaren naast de film), zodat ze niet opnieuw gezocht hoeven te worden. Voorkeur: in de database opslaan (ondertitels zijn klein), dan blijven ze ook als de film is opgeruimd. Bewaren bij de film, of bij series per aflevering (seizoen + aflevering), met de spot waar hij vandaan komt: zelfde spot = direct gebruiken, andere spot = eerst opnieuw zoeken | Wens | .15 | open |
| 25 | 13-12 | Pluginpagina's: `#/plugins`, `#/plugins/boekenlezer`, `#/plugins/lokalemedia`, `#/plugins/spottoevoegen` | Alle panelen op ALLE pagina's versleepbaar maken, zoals op de detailpagina | Wens | .15 | klaar, nog niet uitgerold |
| 26 | 13-12 | Pluginbeheer, plugin aan of uit zetten | Wijziging moet direct zichtbaar zijn (menu, knoppen): pagina automatisch verversen | Bug | .15 | klaar, nog niet uitgerold |
| 27 | 13-12 | Alle velden met een opgeslagen geheim (o.a. TMDB en MDBList, ondertitel-sleutels) | In plaats van tekst ("is ingesteld", "Ingevuld") sterretjes `******` in het veld tonen; typen vervangt de waarde | Wens | .15 | klaar, nog niet uitgerold |
| 29 | 13-12 | Speler op een breed scherm | Gezien op screenshot: speler vult maar ongeveer 40% van de breedte, terwijl "Videospeler: 90% van het scherm" is ingesteld | Opmerking (gezien op screenshot) | .15 | klaar, nog niet uitgerold |
| 30 | 13-12 | Wachtscherm, trailer (YouTube-venster) | Zwarte balken zo klein mogelijk: het trailervenster moet de beeldverhouding van de video volgen (16:9) in plaats van een hoog vlak (hoort bij #15) | Opmerking | .15 | klaar, nog niet uitgerold |
| 31 | 13-12 | Meldingenvenster, tab Spots | Vóór elke regel een kleine poster tonen (nu alleen tekst) | Wens | .15 | klaar, nog niet uitgerold |
| 32 | 13-12 | Meldingen, bureaubladmeldingen | Werken alleen via HTTPS. Keuze nog open: proxy in huis (advies), Cloudflare Tunnel of Tailscale | Vraag | .15 | open |
| 33 | 13-12 | Bovenbalk, knop AI-assistent (demo uit het sjabloon, "Hi Sunny") | Doet niets: uitschakelen | Opmerking | .15 | klaar, nog niet uitgerold |
| 34 | 13-12 | Speler, video en audio | Volume (en dempen) onthouden | Wens | .15 | klaar, nog niet uitgerold |
| 35 | 13-12 | Instellingen, "SABnzbd-verbinding" (todo) | SABnzbd is een plugin: de verbinding hoort bij de plugin (Pluginbeheer), niet als los tabblad in de serverinstellingen | Opmerking | .16 | open |
| 37 | 13-12 | Serverinstellingen, Bibliotheek | Bibliotheek hoort een plugin te zijn, niet een vast tabblad bij de serverinstellingen | Wens | .16 | open |
| 38 | 13-12 | Serverinstellingen, Releasekeuze | Is een gebruikersinstelling: elke gebruiker kiest de eigen voorkeur | Wens | .16 | open |
| 39 | 13-12 | Centrale blacklist | spotlist.store/spotnet/blacklist.xml geeft XML; die moet uitgelezen en opgeslagen worden | Bug | .16 | klaar, nog niet uitgerold |
| 40 | 13-12 | Nieuwsserver, Snelheidstest | Paneel is niet te verslepen (Snelheidslimiet ook niet) | Bug | .16 | klaar, nog niet uitgerold |
| 41 | 13-12 | Instellingen, Wachtwoorden | De wachtwoordentabel is een paneel en versleepbaar | Bug | .16 | klaar, nog niet uitgerold |
| 42 | 13-12 | Instellingen, Downloadmap | Automatisch opruimen is een paneel | Wens | .16 | klaar, nog niet uitgerold |
| 43 | 13-12 | Lokale media | Is een plugin met instellingen op de server: die horen onder Pluginbeheer. Tabblad Mediamappen bij de serverinstellingen vervalt | Wens | .16 | klaar, nog niet uitgerold |
| 44 | 13-12 | Status | Panelen zijn niet te verslepen | Bug | .16 | klaar, nog niet uitgerold |
| 45 | 13-12 | Plugin Lokale media | De plugin is nog niet af (wat er mist nog bespreken) | Wens | .16 | open |
| 36 | 13-12 | Mediamappen (todo, hoort bij #6) | Elke 5 minuten de mediamappen controleren, buiten de gewone verwerking om. Werkt een map niet: die functie in slaapstand, later opnieuw testen en dan vanzelf weer activeren. De server draait altijd door | Wens | .16 | open |
| 28 | 13-12 | Persoonlijke instellingen, tab Speler, "Transparantie laadscherm" (75%) | Lijkt niet te werken: het laadscherm is niet doorzichtig. Bedoeld: de zwarte achtergrond (rond de speler/het laadscherm) moet doorzichtig zijn (screenshots: groot zwart vlak rond speler en wachtscherm) | Bug | .15 | klaar, nog niet uitgerold |
