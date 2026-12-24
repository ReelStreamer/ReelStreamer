import type { Stap } from './rondleiding'

export const bediening: Stap[] = [
  [
    'bovenbalk',
    'Bovenbalk en zoeken',
    'De bovenbalk blijft je vertrekpunt terwijl je tussen de verschillende onderdelen wisselt. Op een smaller scherm kan een deel van de bediening achter een menuknop zitten.',
    [
      'Waar zoek ik een titel?',
      'Kies bijvoorbeeld Series, vul High Country in en druk op Enter. De zoekopdracht neemt de gekozen categorie mee. Stel daarna je andere filters in. Maak de tekst leeg en druk opnieuw op Enter om alle titels in de categorie terug te zien.',
    ],
    [
      'Wat doen de pictogrammen?',
      'Klik op het logo voor het spotoverzicht. Met de pijl naast het menu maak je meer ruimte. De maan of zon wisselt het kleurthema. De vier hoekjes tonen de hele app op volledig scherm. De ronde pijlen halen nieuwe spots op en de bel opent de meldingen.',
    ],
    [
      'Wat betekenen de snelheden bovenin?',
      'Op brede schermen kan Live verkeer de huidige overdracht van de server tonen. Bij het ophalen van bestanden zie je vooral inkomend verkeer. Tijdens het kijken stuurt de server gegevens naar de speler. Kijk voor het uitgebreidere overzicht bij Server status.',
    ],
  ],
  [
    'profielmenu',
    'Accountmenu en wachtwoord',
    'Klik op de letter rechtsboven om te controleren als wie je bent aangemeld. Onder de naam staat je rol. Op een gedeeld apparaat voorkomt dit dat je de voorkeuren van een ander wijzigt.',
    [
      'Welke instellingen open ik hier?',
      'Instellingen brengt een gewone gebruiker naar de persoonlijke keuzes en een beheerder naar de serverinstellingen. Met Mijn pluginvoorkeuren ga je direct naar je eigen voorkeuren. Kies Indeling voor het uiterlijk van deze browser.',
    ],
    [
      'Hoe verander ik mijn wachtwoord?',
      'Kies Mijn wachtwoord. Vul je huidige en nieuwe wachtwoord in. Kies Wachtwoord wijzigen en meld je opnieuw aan. Alleen een beheerder ziet ook de lijst met andere accounts.',
    ],
    [
      'Hoe laat ik een gedeeld apparaat achter?',
      'Kies Afmelden en controleer of het aanmeldscherm verschijnt. Alleen het menu dichtklikken laat de sessie open. Zonder ingeschakelde accounts ziet dit menu er anders uit.',
    ],
  ],
  [
    'indeling',
    'Indeling, thema en leesbaarheid',
    'Pas de weergave aan als tekst te weinig opvalt of het menu veel ruimte inneemt. Test steeds één verandering op de pagina waarop je het probleem merkt.',
    [
      'Wat blijft zichtbaar tijdens scrollen?',
      'Zet de kopbalk vast om de zoekfunctie te blijven zien. Laat het menu staan voor snelle toegang tot categorieën. Menu over de volle hoogte verandert de plaats van het menu ten opzichte van de kopbalk.',
    ],
    [
      'Hoe maak ik ruimte voor meer kaarten?',
      'Gebruik een smal menu voor alleen pictogrammen of klap het menu in. Op een telefoon open je het weer met de menuknop. De gekozen categorieën blijven beschikbaar.',
    ],
    [
      'Hoe verbeter ik het contrast?',
      'Vergelijk donker menu, hoog contrast en kleurenblindstand bij dezelfde kaart. Let op de leesbaarheid van titels en gekleurde labels. Gebruik Standaardinstellingen herstellen als je de indeling opnieuw wilt instellen.',
    ],
  ],
]

export const spelers: Stap[] = [
  [
    'demo-afleveringen',
    'Afleveringen • één video kiezen',
    'Hier zie je welke afzonderlijke videobestanden ReelStreamer in de geopende spot herkent. In dit voorbeeld kun je vier afleveringen kiezen. Je hoeft de eerste vier van het seizoen niet opnieuw te bekijken.',
    [
      'Hoe start ik aflevering 6?',
      'Zoek S02E06 en controleer de bestandsnaam op dezelfde regel. Klik daar op Afspelen. Met de pijl ernaast download je het gekozen bestand. De grootte onder de naam hoort bij die ene video.',
    ],
    [
      'Wat als er alleen een volgnummer staat?',
      'De speler herkent onder meer S02E06 en 2x06. Als de naam geen bruikbaar nummer bevat, zie je het nummer van de regel. Vergelijk dan de bestandsnaam en de beschrijving. Regel 1 kan bijvoorbeeld aflevering 5 zijn.',
    ],
    [
      'Waarom is de lijst soms nog leeg?',
      'Bij een ingepakte uitgave leest ReelStreamer eerst het archief. Wacht tot de melding verdwijnt. Ontbreken er daarna afleveringen, kijk dan in Bestanden in NZB en bij Seizoenen of een andere spot het ontbrekende deel bevat.',
    ],
  ],
  [
    'demo-wachten',
    'Video voorbereiden en bufferen',
    'Een video kan soms direct beginnen. Bij een samengeperst archief moet de server eerst bestanden ophalen en uitpakken. Het voortgangsscherm laat zien waarom je nog geen beeld hebt.',
    [
      'Wat betekenen de vier stappen?',
      'Downloaden haalt de delen op. Repareren gebruikt waar mogelijk herstelgegevens om ontbrekende stukken te herstellen. Uitpakken maakt het videobestand beschikbaar. Daarna kan Afspelen beginnen. Een vinkje betekent klaar, de gevulde stip markeert de huidige stap en een open cirkel een volgende stap.',
    ],
    [
      'Waarom verandert de resterende tijd?',
      'De schatting gebruikt de gemeten snelheid. Die kan veranderen wanneer andere gebruikers tegelijk downloaden. Het percentage hoort bij de getoonde fase. Na het downloaden kan er dus nog tijd nodig zijn voor repareren en uitpakken. Verschijnt er een trailer, kies dan Naar de film om die voorvertoning te verlaten.',
    ],
    [
      'Wat is het verschil met Buffer vullen?',
      'De buffer is een voorraad speelbare seconden. Bij 30 van 60 seconden is de helft van de ingestelde voorraad gevuld. Nu afspelen laat je eerder beginnen. Wacht liever op de volledige voorraad als het beeld steeds pauzeert. De gewenste wachttijd stel je in bij Persoonlijke instellingen → Speler.',
    ],
  ],
  [
    'videobalk',
    'Videospeler • beeld, geluid en toetsen',
    'De bovenste balk van de video bevat de titel, de beschikbare ondertitels, Meer en Sluiten. Beweeg de aanwijzer over het beeld of tik op de video voor de afspeelknoppen van de browser.',
    [
      'Afspelen, pauzeren en spoelen',
      'Druk op de spatiebalk of K om te pauzeren en verder te kijken. Met ← en → ga je tien seconden terug of vooruit. J en L springen dertig seconden. Sleep de tijdlijn voor een grotere sprong. Wacht na het verspringen even tot de nieuwe positie is geladen.',
    ],
    [
      'Geluid, ondertitels en volledig scherm',
      'Met ↑ en ↓ verander je het volume met vijf procentpunten. M dempt het geluid of zet het terug aan. C schakelt de beschikbare ondertiteling aan of uit. F wisselt volledig scherm. Sluit een open keuzelijst voordat je de sneltoetsen gebruikt.',
    ],
    [
      'Waar zijn de extra sprongknoppen?',
      'Als de server de video omzet voor de browser, verschijnen −30 s, +30 s en +5 min. Bij rechtstreeks afspelen gebruik je de normale tijdlijn. Sluit met het kruisje of Esc. Verlaat eerst volledig scherm als Esc alleen het beeld verkleint.',
    ],
  ],
  [
    'onlineondertitels',
    'CC en online ondertitels',
    'Gebruik eerst de keuzelijst CC voor ondertitels die al bij de video horen. Kies CC · Uit als je de tekst wilt verbergen. Ontbreekt de gewenste taal, open Meer → Ondertitels online zoeken.',
    [
      'Hoe kies ik uit de resultaten?',
      'ReelStreamer toont maximaal tien resultaten en activeert de eerste treffer. Beste match markeert die eerste keuze. Past precies betekent dat het ondertitelbestand aan de hand van de video is herkend. Het aantal downloads geeft aan hoe vaak het is opgehaald.',
    ],
    [
      'Wat betekent SDH?',
      'SDH is bedoeld voor doven en slechthorenden. Naast gesprekken kan de tekst bijvoorbeeld vermelden wie spreekt of dat er een deur dichtvalt. Klik op een andere regel om te wisselen. Test een dialoog aan het begin en verderop in de video.',
    ],
    [
      'Waarom krijg ik geen treffers?',
      'Controleer de taalkeuze onder Mijn pluginvoorkeuren en bij een serie het seizoen en afleveringsnummer. Bij Daglimiet bereikt kun je later opnieuw zoeken. Ontbreekt de optie in Meer, laat de beheerder de plugin Ondertitels en de sleutels van de bronnen controleren.',
    ],
  ],
  [
    'videomeer',
    'Videospeler • het menu Meer',
    'Meer bevat extra manieren om de video te openen. De opties hangen af van je apparaat, de ingestelde spelers en de status van de download.',
    [
      'Wat kies ik om verder te bladeren?',
      'Nieuw tabblad houdt de spot in de huidige browser beschikbaar. Nieuw venster is handig op een tweede scherm. Als de speler al in een los venster staat, ontbreken deze keuzes. Controleer bij een geblokkeerde pop-up de browsermelding.',
    ],
    [
      'Waarvoor gebruik ik Kopieer streamadres?',
      'Plak het adres in een vertrouwde speler die een netwerkstream kan openen. De speler heeft verbinding met de server nodig. Het gekopieerde adres kan toegang tot de inhoud geven. Deel het daarom niet in een openbaar bericht.',
    ],
    [
      'Hoe sluit ik veilig af?',
      'Gebruik Sluiten als je alleen wilt stoppen met kijken. Download stoppen onderbreekt een lopende taak en Download verwijderen haalt de serverdownload weg. Bij Tijdelijke bestanden kan de beheerder ook automatisch wissen bij het sluiten hebben ingeschakeld.',
    ],
  ],
  [
    'externespelers',
    'VLC en andere externe videospelers',
    'Een externe speler kan helpen wanneer de browser wel beeld maar geen geluid geeft, of de videocodec niet ondersteunt. Open Persoonlijke instellingen → Speler → Externe spelers om te bepalen welke keuzes onder Meer staan.',
    [
      'Waarom downloadt VLC een klein bestand?',
      'Op een computer levert Open in VLC een .m3u-afspeellijst op. Open het gedownloade bestand met VLC. De lijst verwijst naar de video op de server. Je hebt dus nog verbinding nodig. Op telefoon of tablet probeert ReelStreamer VLC direct te openen.',
    ],
    [
      'Welke andere spelers kan ik gebruiken?',
      'Op Windows is er PotPlayer. Op de Mac zijn IINA en Infuse opties. Infuse is er ook voor iPhone en iPad en op Android kun je MX Player kiezen. Andere speler (.m3u) gebruikt op een computer het programma dat aan dat bestandstype is gekoppeld.',
    ],
    [
      'Ik selecteer de speler, maar er gebeurt niets',
      'Controleer of de app op dit apparaat is geïnstalleerd en of je browser toestemming vraagt om haar te openen. Kijk ook bij de browserdownloads of er een .m3u klaarstaat. De keuze in ReelStreamer installeert zelf geen afspeelprogramma.',
    ],
  ],
  [
    'demo-boeken',
    'Boeken • een uitgave openen',
    'Kies Boeken in het menu, open een spot en ga naar Inhoud → Boeken. Je ziet per bestand de titel, het bestandsformaat en, als de grootte bekend is, hoeveel ruimte het inneemt.',
    [
      'Wat is het verschil tussen Lezen en de pijl?',
      'Met Lezen open je het gekozen boek in een leesvenster. Bij ondersteunde formaten kun je ook op de titel of de omslag klikken. De pijl bewaart alleen het gekozen bestand op je apparaat. Zo kun je het later openen in je eigen leesapp.',
    ],
    [
      'Welk formaat moet ik kiezen?',
      'EPUB is geschikt voor tekst en hoofdstukken. PDF bewaart een vaste pagina-indeling. CBZ en CBR bevatten doorgaans afbeeldingen van strippagina’s. Bij MOBI en AZW kan de titel in de lijst staan zonder leesknop. Download die bestanden voor een passende e-reader.',
    ],
    [
      'Waarom blijft er Ophalen staan?',
      'De lezer haalt eerst het bestand op. Een ingepakte verzameling moet mogelijk eerst worden uitgepakt. Wacht tot de stap klaar is voordat je een volgend boek kiest. Bij CBR gebruikt ReelStreamer de boekenlezerplugin om de pagina’s op te halen.',
    ],
  ],
  [
    'boekvenster',
    'Boekenlezer • bladeren en verder lezen',
    'Boven het leesvenster staat de bestandsnaam. In het voorbeeld is Het eiland.epub geopend en staat de lezer bij het tweede onderdeel van twaalf.',
    [
      'Betekent 2 van 12 altijd pagina 2?',
      'Bij een EPUB telt de lezer onderdelen zoals hoofdstukken. Scroll binnen een lang hoofdstuk en kies daarna Volgende. Met Vorige ga je terug. Bij een strip bladert de lezer door afbeeldingen. Aan het begin of einde is één van de knoppen uitgeschakeld.',
    ],
    [
      'Hoe vind ik mijn leesplek terug?',
      'Sluit het leesvenster met het kruisje en open hetzelfde bestand opnieuw in dezelfde browser. De ingebouwde lezer bewaart het nummer van het onderdeel onder de bestandsnaam. De precieze regel binnen een lang hoofdstuk kan verschillen. Een andere browser of gewiste sitegegevens kunnen je weer bij het begin brengen.',
    ],
    [
      'Waarom ziet een PDF er anders uit?',
      'PDF opent in de PDF-weergave van je browser. Gebruik daar de eigen bediening voor pagina’s en zoom. Stel voor een groter leesvenster bij Persoonlijke instellingen → Speler de Boekenlezer in op 100 procent en open het boek opnieuw.',
    ],
  ],
  [
    'demo-nummers',
    'Muziek • album en afspeellijst',
    'Kies Muziek, open het album en ga naar het tabblad Muziek. De lijst toont welke audiobestanden ReelStreamer heeft herkend. In het voorbeeld staan drie nummers.',
    [
      'Hoe begin ik bij het tweede nummer?',
      'Klik op de titel of hoes in regel 2. Het gekozen nummer wordt gemarkeerd. Alles afspelen selecteert de lijst vanaf het eerste nummer. Staat Autoplay uit, druk dan op de afspeelknop in de balk onderaan om te beginnen.',
    ],
    [
      'Kan ik één nummer opslaan?',
      'Klik op de downloadpijl op de juiste regel. Controleer bij een dubbelalbum ook de mapnaam en de titel. Met DDL op de spot kun je juist de volledige uitgave ophalen.',
    ],
    [
      'Waarom zie ik geen nummers?',
      'Wacht als de inhoud van het archief nog wordt gelezen. Kies Download en uitpakken wanneer de speler dat vraagt. Controleer de voortgang voordat je Opnieuw proberen kiest. Kijk bij Bestanden in NZB of de spot daadwerkelijk muziekbestanden bevat.',
    ],
  ],
  [
    'muziekbalk',
    'Muziekspeler • bedienen tijdens het bladeren',
    'Tijdens het luisteren blijft de muziekbalk onderaan de app staan. Je kunt vanuit het album naar een andere categorie gaan zonder de lijst kwijt te raken. De voorbeeldbalk staat klaar voor nummer twee.',
    [
      'Wat doen de knoppen van links naar rechts?',
      'Naast de hoes en titel ga je met ⏮ naar het vorige nummer. Gebruik de afspeelknop voor starten of pauzeren en de tijdlijn om binnen het nummer te springen. Met de luidspreker wijzig je het volume. De extra opties achter de drie puntjes verschillen per browser.',
    ],
    [
      'Waarom stopt het na één nummer?',
      'Zet Autoplay aan om aan het einde automatisch naar het volgende nummer te gaan. Met Autoplay uit bepaal je zelf wanneer je begint. Kies ⏭ om één nummer verder te gaan. Aan het einde van de lijst is die knop uitgeschakeld.',
    ],
    [
      'Hoe pauzeer of sluit ik de speler?',
      'Pauzeren bewaart de huidige lijst. Het kruisje sluit de balk en maakt de lijst leeg. Bij het openen van de videospeler in dezelfde app pauzeert de muziek zodat je geen twee geluidsbronnen hoort. Controleer bij stilte ook de dempstand. Video en muziek delen de bewaarde volumestand in deze browser.',
    ],
  ],
]
