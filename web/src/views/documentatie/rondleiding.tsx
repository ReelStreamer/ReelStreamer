import { bediening, spelers } from './spelers'
import { Link } from 'react-router'
import { Beeld } from './illustraties'

export type Stap = [id: string, titel: string, doel: string, ...uitleg: [string, string][]]

const route: Stap[] = [
  [
    'allespots',
    'Overzichtspagina • Alle spots',
    'Hier begint je zoektocht. Links kies je een soort media, bovenaan beperk je de resultaten en daaronder open je een uitgave. Volg in deze rondleiding de serie High Country, van de eerste kaart tot de juiste aflevering.',
    [
      'Waar begin ik?',
      'Kies Alles als je door het volledige aanbod wilt bladeren. In het voorbeeld staan films, series en muziekalbums naast elkaar. Weet je al dat je een serie zoekt? Kies dan links Series om de andere soorten weg te laten.',
    ],
    [
      'Waarom zie ik twee verschillende aantallen?',
      '419.665 bovenaan is het aantal spots in dit overzicht op het moment van de opname. De 367 naast Alles telt alleen de nieuwe spots van de laatste 24 uur. Als meerdere uitgaven samen op één kaart staan, zie je minder kaarten dan spots.',
    ],
    [
      'Waar moet ik klikken?',
      'Klik op de afbeelding of titel van High Country om eerst de inhoud te bekijken. De knoppen onderaan de kaart voeren direct een actie uit. Gebruik ze pas als je weet welke uitgave je nodig hebt. Klik in deze handleiding op een schermafbeelding om de kleine tekst te vergroten.',
    ],
  ],
  [
    'mediatype',
    'Filteren op type media',
    'Gebruik Categorieën om met één klik de lijst te beperken. De gekleurde teller helpt je zien in welke categorie sinds gisteren nieuwe spots zijn verschenen.',
    [
      'Films of Series?',
      'Kies Films voor losse films. Kies Series als je afleveringen, seizoenen of een serie als geheel zoekt. In het voorbeeld zijn er 27 nieuwe seriespots. Daar kunnen meerdere uitgaven van dezelfde serie tussen zitten.',
    ],
    [
      'Wat vind ik in de andere categorieën?',
      'Kies Muziek voor albums en nummers, Boeken voor boeken en strips, Spellen voor games en Apps voor software. Erotiek heeft een eigen categorie. Met Alles ga je terug naar alle zichtbare soorten.',
    ],
    [
      'Waarom vind ik mijn titel niet via Filter?',
      'Het veld Filter boven het zijmenu zoekt een menuoptie. Gebruik voor de naam van een film of serie het zoekveld in de bovenbalk. Ontbreekt een categorie in het menu, controleer Persoonlijke instellingen → Overzicht → Hoofdcategorieën.',
    ],
  ],
  [
    'seriefilter',
    'Filterbalk • de juiste versie vinden',
    'Na de keuze Series verschijnen filters voor video. Begin met de serienaam. Voeg pas daarna de kenmerken toe die voor jou belangrijk zijn.',
    [
      'Ik wil Nederlandse ondertitels',
      'Open Taal/ondertitels en kies de passende optie. Gebruik Resolutie voor de beeldgrootte, bijvoorbeeld 1080p. Controleer bij de spot of Nederlands bij de gesproken taal of bij de ondertitels staat. De vermelding NL Retailsubs gaat over ondertitels.',
    ],
    [
      'Ik wil het aantal resultaten beperken',
      'Met Genre beperk je het soort verhaal. Formaat en Bron gaan over de uitvoering en de herkomst van de opname. Overig bevat aanvullende kenmerken. Met In titel zoek je gerichter dan met In alles. Kies Jaar of een beginletter als je gelijknamige titels ziet. Nieuwste eerst verandert de volgorde.',
    ],
    [
      'Waarom zie ik maar één kaart?',
      'In Alles beperkt Toon alleen series het aanbod tot series. Binnen Series toont Alleen series elke serie één keer. Samenvoegen bundelt versies van dezelfde titel. Zet beide schakelaars in Series uit om afzonderlijke spots te vergelijken. Met het lijstpictogram rechts wissel je van kaarten naar regels.',
    ],
  ],
  [
    'seriekaart',
    'Een spotkaart lezen',
    'Op deze kaart kun je al zien dat High Country een serie is en dat deze spot alleen aflevering 5 tot en met 8 van seizoen 2 vermeldt. Voor aflevering 1 moet je dus verder zoeken.',
    [
      'Wat betekenen de labels?',
      'Het televisiepictogram geeft de soort aan. Nieuw betekent dat de spot in de afgelopen 24 uur is geplaatst. 2 versies betekent dat je kunt vergelijken. De 10,14 GB rechtsboven hoort bij deze uitgave. Het tekstballonnetje telt de reacties. De ster met een cijfer toont de beoordeling.',
    ],
    [
      'Welke ster bewaart wat?',
      'Onderaan staat de afzender Cdevil. Met de ster bij de afzender volg je deze spotter. Met de andere ster bewaar je alleen deze spot. Boven de lijst vind je die twee keuzes terug bij Spotters en Favorieten.',
    ],
    [
      'Wat doen DDL, Naar mijn media en NZB?',
      'DDL (Direct Download) bereidt de inhoud voor om die op je apparaat op te slaan. Naar mijn media gebruikt de mediamappen van de server. NZB downloadt het kleine bestand met verwijzingen naar de inhoud voor een downloadprogramma. Kies de afbeelding als je eerst de afleveringen wilt bekijken.',
    ],
  ],
  [
    'spotdetail',
    'Detailpagina • wat staat waar?',
    'Op de detailpagina komen twee soorten informatie samen. De poster, het verhaal en de acteurs gaan over de serie. De datum, grootte en bestanden horen bij de gekozen uitgave.',
    [
      'Bovenaan een versie kiezen',
      'Controleer de titel en kijk bij Ook beschikbaar als. Een andere versie kan andere talen, bestanden of afleveringen bevatten. De balk eronder vertelt wie de spot plaatste en hoe groot de uitgave is.',
    ],
    [
      'Een eerste indruk krijgen',
      'Lees Omschrijving van TMDB en bekijk Cast en regie. Gebruik Trailer als je eerst een voorvertoning wilt zien. Met het minteken rechtsboven klap je een paneel in om meer ruimte te maken.',
    ],
    [
      'Controleren wat je gaat kijken',
      'Zoek onder Inhoud de Beschrijving van de spotter en open Afleveringen. In het voorbeeld hoort de poster bij de hele serie, terwijl de spot maar een deel van het tweede seizoen bevat. Controleer daarom de nummers vóór je Afspelen kiest.',
    ],
  ],
  [
    'spotinfo',
    'Versies, datums en beoordelingen',
    'Gebruik de gegevensbalk om uitgaven met dezelfde titel van elkaar te onderscheiden. De belangrijkste vraag is of deze spot de uitvoering bevat die jij zoekt.',
    [
      '10,1 GB of 10,2 GB?',
      'De geopende spot is 10,1 GB. Onder Ook beschikbaar als staat een andere versie van 10,2 GB. Klik op die versie en vergelijk de beschrijving en bestanden. Een groter pakket hoeft geen betere beeldkwaliteit te hebben.',
    ],
    [
      'Waarom staat er 2024 én 2026?',
      'Het jaartal bij High Country en Verschijnt gaan over de serie. Datum is het moment waarop de spot is geplaatst. Een later seizoen kan dus jaren na de eerste verschijningsdatum zijn gedeeld. Klik op de naam van de spotter om op die naam te zoeken.',
    ],
    [
      'Wat betekenen TMDB en IMDb?',
      'Dit zijn beoordelingen uit verschillende filmdatabanken. TMDB toont hier 60 procent en IMDb 7,1 op 10. De cijfers gaan over de titel. Ze vertellen niet of de bestanden compleet zijn. Reacties geeft het aantal berichten over deze specifieke spot aan.',
    ],
  ],
  [
    'spotacties',
    'Afspelen, bewaren of verder bladeren',
    'Gebruik de knoppen rechtsboven om een actie te kiezen zonder eerst terug te gaan naar de spotlijst.',
    [
      'Eerst kijken of het iets voor je is',
      'Kies Trailer voor een voorproefje. De ster bewaart de spot voor later. Via Favorieten in het overzicht vind je deze uitgave terug.',
    ],
    [
      'Nu kijken of een bestand bewaren',
      'Afspelen start de speler. Gebruik bij een serie liever de knop naast de gewenste aflevering als er meerdere in het pakket zitten. DDL (Direct Download) bereidt een download voor. Wacht vervolgens op Opslaan.',
    ],
    [
      'Wat doen Vorige, Volgende en het kruisje?',
      'Vorige en Volgende bladeren door spots uit het overzicht. Voor de volgende aflevering binnen hetzelfde pakket gebruik je Afleveringen. Met het kruisje sluit je het detailvenster.',
    ],
  ],
  [
    'tmdbtekst',
    'Omschrijving van TMDB',
    'Deze korte samenvatting komt uit The Movie Database (TMDB). Lees haar om te controleren of de titel het verhaal is dat je bedoelt.',
    [
      'Waarom zie ik twee beschrijvingen?',
      'De omschrijving hier vertelt waar High Country over gaat. De Beschrijving onder Inhoud is door de spotter toegevoegd en gaat ook over de gedeelde uitvoering. Daar zoek je naar seizoen, aflevering, formaat en ondertiteling.',
    ],
    [
      'Wat als de omschrijving niet klopt?',
      'Vergelijk het jaar en de namen van de acteurs met de titel van de spot. Bij gelijknamige producties kan de verkeerde omschrijving verschijnen. Controleer de bestandsnamen voordat je op de poster afgaat.',
    ],
  ],
  [
    'cast',
    'Cast en regie',
    'Hier zie je wie de serie heeft gemaakt en wie erin speelt. Gebruik het paneel om een bekende acteur te herkennen en ander werk van die persoon te vinden.',
    [
      'Hoe lees ik de rij?',
      'Onder een portret staat de naam en daaronder de rol of functie. Leah Purcell speelt bijvoorbeeld Andrea Whitford. Bedenker duidt een maker van de serie aan. Een beginletter verschijnt als er geen portret beschikbaar is.',
    ],
    [
      'Hoe vind ik andere titels?',
      'Schuif de rij horizontaal om meer personen te zien. Klik op een gekoppelde naam of foto. Kijk op de persoonspagina bij Bekend van en open een titel die je aanspreekt. Ontbreekt de koppeling, dan kun je die persoon hier alleen bekijken.',
    ],
  ],
  [
    'meerzoalsdit',
    'Meer zoals dit',
    'Vind je High Country interessant en wil je nog een vergelijkbare serie ontdekken? Hier zie je suggesties waarvoor ReelStreamer ook een spot in jouw overzicht heeft gevonden.',
    [
      'Hoe kies ik een volgende serie?',
      'Vergelijk het jaar en de beoordeling onder de posters. C.B. Strike staat hier met 2017 en een score van 7,3. Klik op de poster of titel om de detailpagina te openen. Je kunt eerst de omschrijving lezen of een trailer bekijken.',
    ],
    [
      'Kan ik meteen kijken?',
      'De aanwezigheid van een spot betekent dat er een uitgave is gevonden. Controleer welke seizoenen en afleveringen die uitgave bevat. Bewaar de spot met de ster of start de gewenste aflevering.',
    ],
    [
      'Waarom ontbreekt dit paneel soms?',
      'ReelStreamer vergelijkt de suggesties uit TMDB met de beschikbare spots. Als geen bijpassende spot wordt gevonden, blijft het paneel weg. Zoek in dat geval zelf op de titel of zet hem op je wensenlijst.',
    ],
  ],
  [
    'seizoenen',
    'Seizoenen • wisselen van seizoen',
    'Hier spring je naar andere spots van dezelfde serie. Dat is handig als je bijvoorbeeld midden in seizoen 2 belandt maar bij seizoen 1 wilt beginnen.',
    [
      'Wat betekent de blauwe knop?',
      'Blauw markeert de spot die nu openstaat. In het voorbeeld is dat seizoen 2. Kies Hele seizoen naast Seizoen 1 om de detailpagina van die andere spot te openen. Je start daarmee nog geen video.',
    ],
    [
      'Bevat Hele seizoen alle afleveringen?',
      'Controleer dit altijd in de Beschrijving. ReelStreamer herkent het seizoen aan de titel. Als het geen afzonderlijk afleveringsnummer herkent, kan de knop Hele seizoen heten. De voorbeeldspot noemt alleen aflevering 5 tot en met 8 van acht.',
    ],
    [
      'Wanneer zie ik E01, E02 of E03?',
      'Als ReelStreamer afzonderlijke afleveringen in andere spottitels herkent, kunnen ze hier als losse links staan. Het tabblad Afleveringen onder Inhoud kijkt juist naar de bestanden in de spot die je nu hebt geopend.',
    ],
  ],
  [
    'seriedelen',
    'Inhoud • de tabbladen gebruiken',
    'Gebruik deze tabbladen om van de algemene informatie over de serie naar de werkelijke inhoud van het pakket te gaan.',
    [
      'Welk tabblad heb ik nodig?',
      'Lees Beschrijving om te weten wat de spotter deelt. Kies Bestanden in NZB voor de bestandslijst. Ruwe NFO toont het oorspronkelijke bericht. Open Afleveringen als je één video uit het pakket wilt starten.',
    ],
    [
      'Hoe zet ik mijn favoriete tabblad vooraan?',
      'Sleep bijvoorbeeld Afleveringen naar de eerste positie. ReelStreamer onthoudt de volgorde en opent het eerste beschikbare tabblad bij een volgende spot. Bij een album of boek vind je hier andere tabbladen.',
    ],
  ],
  [
    'beschrijving',
    'Beschrijving • de uitgave herkennen',
    'De spotter geeft hier uitleg over het pakket. Lees eerst de korte technische regel boven het verhaal. Die vertelt vaak meer over de inhoud dan de poster.',
    [
      'Wat betekent S02E05 tm 08?',
      'S02 staat voor seizoen 2. E05 tm 08 betekent aflevering 5, 6, 7 en 8. Het zijn dus vier afleveringen. Zoek je het begin van het seizoen, zoek dan een spot met S02E01 of aflevering 1 in de beschrijving.',
    ],
    [
      'Hoe lees ik 1080p AMZN WEB-DL DDP5.1 H.264?',
      '1080p geeft de beeldresolutie aan. AMZN WEB-DL noemt Amazon als online bron. DDP5.1 staat voor Dolby Digital Plus met 5.1-geluid. H.264 is de manier waarop het beeld is opgeslagen. Deze gegevens helpen je beoordelen of je speler de uitgave aankan.',
    ],
    [
      'Is Nederlands de gesproken taal?',
      'NL Retailsubs duidt op Nederlandse ondertitels. De gesproken taal kan anders zijn. Controleer de beschikbare geluidssporen en ondertiteling in de speler. Een link onder de beschrijving kan naar meer informatie buiten ReelStreamer leiden.',
    ],
  ],
  [
    'nzbarchief',
    'Bestanden in NZB • archiefdelen',
    'Een NZB is een lijst van verwijzingen naar bestanden op Usenet. In dit voorbeeld staan 112 bestanden vermeld. Het aantal afleveringen lees je op een andere plek.',
    [
      'Waarom zoveel bestanden voor vier afleveringen?',
      'Grote bestanden worden vaak samen ingepakt en in kleinere stukken verdeeld. De namen eindigen hier op part001.rar, part002.rar en part003.rar. Deze delen horen bij hetzelfde archief. Deel 005 is dus niet automatisch aflevering 5.',
    ],
    [
      'Moet ik ieder deel afzonderlijk openen?',
      'Nee. Open Afleveringen en wacht terwijl ReelStreamer het archief leest. Bij een bruikbare lijst kies je de video op afleveringsnummer. Wil je het pakket bewaren, gebruik dan DDL en wacht op de beschikbare opties.',
    ],
    [
      'Waarvoor gebruik ik deze lijst dan?',
      'Controleer of er losse video’s, ondertitelbestanden of archiefdelen in het pakket staan. Een .srt is doorgaans een ondertitelbestand. Een .par2 bevat herstelgegevens. Een vermelding in de NZB zegt op zichzelf nog niet dat elk deel kan worden opgehaald.',
    ],
  ],
  [
    'ruwenfo',
    'Ruwe NFO • het oorspronkelijke bericht',
    'Dit tabblad toont de bron van de spot als platte tekst. Het helpt als de titel verkeerd wordt herkend of als je een beheerder precies wilt vertellen welke spot problemen geeft.',
    [
      'Welke regels zijn nuttig?',
      'Subject is de oorspronkelijke titel. In dit voorbeeld staat daar seizoen 2, aflevering 5 tot en met 8. From vermeldt de afzender. Newsgroups noemt de nieuwsgroep van het bericht. Message-ID is de unieke verwijzing waarmee twee bijna gelijke spots te onderscheiden zijn.',
    ],
    [
      'Waarom staan er lange reeksen tekens?',
      'X-XML bevat gegevens waaruit ReelStreamer onder andere de beschrijving en verwijzingen kan lezen. Andere regels bevatten technische gegevens en handtekeningen. Je hoeft daar niets mee te doen om te kijken. NNTP-Posting-Date kan in UTC staan en daardoor afwijken van de lokale tijd.',
    ],
    [
      'Wat stuur ik mee bij een probleem?',
      'Geef de beheerder de titel, de Message-ID, het tijdstip en de foutmelding. Meestal is dat genoeg om gericht te zoeken. Laat de rest van het bericht weg als die gegevens niet nodig zijn.',
    ],
  ],
]

function reeks(groep: string, stappen: Stap[], vervolg: [string, string]) {
  return stappen.map(([id, titel, doel, ...uitleg], i) => {
    const volgende = stappen[i + 1] ?? vervolg
    return {
      id,
      titel,
      groep,
      pad: '',
      trefwoorden: [doel, ...uitleg.flat()].join(' '),
      tekst: (
        <>
          <p>{doel}</p>
          <Beeld beeld={id} kop={titel} />
          {uitleg.map(([kop, tekst]) => (
            <div key={kop} className="doc-deel">
              <h4 className="h5 mt-4">{kop}</h4>
              <p>{tekst}</p>
            </div>
          ))}
          <div className="d-print-none border-top pt-3">
            <Link to={'/documentatie/' + volgende[0]}>Verder naar {volgende[1]} →</Link>
          </div>
        </>
      ),
    }
  })
}
export const rondleiding = [
  ...reeks('Van overzicht naar detail', route, ['demo-afleveringen', 'Afleveringen']),
  ...reeks('Spelers en boekenlezer', spelers, ['instelling-speler', 'Spelerinstellingen']),
  ...reeks('Bovenbalk en account', bediening, ['instelling-weergave', 'Overzicht']),
]
