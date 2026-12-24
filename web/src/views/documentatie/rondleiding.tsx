import { bediening } from './bediening'
import { overzicht } from './overzicht'
import { spelers } from './spelers'
import { Link } from 'react-router'
import { Beeld } from './illustraties'

export type Stap = [id: string, titel: string, doel: string, ...uitleg: [string, string][]]

const route: Stap[] = [
  ...overzicht,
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
