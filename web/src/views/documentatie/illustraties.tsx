const beelden = import.meta.glob<string>('./beelden/*.png', { eager: true, import: 'default', query: '?url' })

type Onderdeel = [beeld: string, kop: string, ...stappen: string[]]
export const onderdelen: Record<string, Onderdeel[]> = {
  gebruikers: [
    [
      'toevoegen',
      'Een gebruiker toevoegen',
      'Ga naar Beheer → Gebruikers. Vul in Gebruiker toevoegen een herkenbare naam in. Dit is de naam waarmee de gebruiker zich aanmeldt.',
      'Kies een uniek wachtwoord van minimaal tien tekens. Deel het rechtstreeks met de gebruiker.',
      'Kies bij Rol voor Gebruiker om te kijken en downloaden. Een Beheerder kan ook accounts verwijderen, koppelingen aanpassen en servergegevens wissen.',
      'Klik op Toevoegen. Vraag de gebruiker om na het aanmelden een eigen wachtwoord te kiezen.',
    ],
    [
      'accounts',
      'Controleren wie toegang heeft',
      'Zoek de nieuwe naam in Accounts. Het getal boven de tabel geeft het aantal accounts aan. Aan (jij) herken je het account waarmee je nu werkt.',
      'Controleer de kolom Rol. Klopt die niet? Kies Wijzigen op dezelfde regel.',
    ],
    [
      'eigen',
      'Je eigen beheerderswachtwoord wijzigen',
      'Vul in Mijn wachtwoord eerst je huidige wachtwoord in. Kies daarna een nieuw wachtwoord.',
      'Klik op Wachtwoord wijzigen. Meld je opnieuw aan met het nieuwe wachtwoord. Om iemand anders te helpen gebruik je Wijzigen in de accountlijst.',
    ],
  ],
  accountbeheer: [
    [
      'wijzigen',
      'Rol aanpassen of toegang herstellen',
      'Kies in Accounts de regel van de juiste persoon en klik op Wijzigen. Controleer de naam boven het formulier.',
      'Pas de rol alleen aan als de toegangsrechten moeten veranderen. Laat Nieuw wachtwoord leeg als de gebruiker het huidige wachtwoord wil houden.',
      'Is de gebruiker het wachtwoord vergeten? Vul dan een nieuw wachtwoord in en kies Opslaan. Geef het veilig door.',
    ],
    [
      'verwijderen',
      'Een account definitief verwijderen',
      'Controleer of er een beheerder overblijft die zich kan aanmelden. Kies Verwijderen op de regel van het oude account.',
      'Lees de naam in de bevestiging. Kies Annuleren als je alleen de rol wilt aanpassen. Bevestig het verwijderen uitsluitend als het account definitief weg mag.',
    ],
  ],
  'instelling-verbindingen': [
    [
      'server',
      'Nieuwsserver kiezen',
      'Open Serverinstellingen → NewsServer. Geef de verbinding een bijnaam die je herkent. De naam is geen inlognaam.',
      'Kies je provider om het adres en de poort in te vullen of neem de hostnaam en poort over uit de gegevens van je provider. Het getoonde adres is een voorbeeld.',
      'Controleer SSL. Gebruik de beveiligde poort die je provider opgeeft. Een verkeerd gekozen poort kan een verbindingsfout veroorzaken.',
    ],
    [
      'account',
      'Inloggen bij de provider',
      'Vul de gebruikersnaam en het wachtwoord van je nieuwsabonnement in. Die kunnen afwijken van je ReelStreamer-account.',
      'Kies Wijzigen als er al een wachtwoord is opgeslagen en je het wilt vervangen. Met Wissen verwijder je het bewaarde wachtwoord bij het opslaan.',
    ],
    [
      'limiet',
      'Verbindingen verdelen en testen',
      'Neem bij Maximum verbindingen de limiet van je abonnement over. Gebruikt een ander programma hetzelfde account? Reserveer daarvoor voldoende verbindingen.',
      'Kies hoeveel verbindingen de synchronisatie mag gebruiken. In het voorbeeld blijven van acht verbindingen na aftrek van twee nog zes over voor streamen en downloaden.',
      'Vul bij Retentie in jaren in hoe ver de opslag van je provider teruggaat. Oudere bestanden kunnen ontbreken.',
      'Kies Test verbinding. Controleer bij een aanmeldfout de accountgegevens en bij een time-out de host en poort. Kies daarna Opslaan.',
    ],
    [
      'snelheid',
      'De snelheid meten',
      'Open eerst een NZB via de bovenbalk. Keer terug naar Snelheidstest en kies een beschikbare NZB.',
      'De test haalt echte delen op en verbruikt dataverkeer. Test bij voorkeur zonder andere actieve downloads.',
    ],
  ],
  'instelling-meenemen': [
    [
      'exporteren',
      'Een reservekopie maken',
      'Kies een wachtwoord van minimaal acht tekens en herhaal het. Met dit wachtwoord open je later het versleutelde bestand.',
      'Klik op Instellingen exporteren. Controleer of het bestand is gedownload en bewaar het wachtwoord apart.',
    ],
    [
      'importeren',
      'Instellingen terugzetten',
      'Exporteer eerst de huidige instellingen. Selecteer daarna bij Exportbestand de reservekopie die je wilt terugzetten.',
      'Vul het wachtwoord van die kopie in. Instellingen importeren overschrijft de huidige instellingen. Bevestig alleen als je die wilt vervangen.',
      'Test na het herladen de nieuwsserver en controleer de paden en gekoppelde diensten op de nieuwe server.',
    ],
  ],
  'instelling-speler': [
    [
      'venster',
      'Kiezen waar de video opent',
      'Kies In de pagina om op hetzelfde scherm te kijken of Pop-up over de pagina om de spot op de achtergrond te houden.',
      'Met Nieuw venster of Nieuw tabblad blijft de spot apart open. De browser kan toestemming vragen voor pop-ups. Deze voorkeur geldt op dit apparaat.',
    ],
    [
      'ondertitels',
      'Ondertitels automatisch aanzetten',
      'Schakel Ondertitels standaard aan in en kies je taal. Een voorkeur werkt alleen als er een passende ondertiteling beschikbaar is.',
      'Gebruik tijdens het kijken CC om tijdelijk een andere taal te kiezen of de tekst uit te zetten.',
    ],
    [
      'buffer',
      'Grootte en wachttijd afstellen',
      'Stel de grootte van de videospeler en boekenlezer afzonderlijk in. Kies 100% voor het hele scherm. De transparantie bepaalt hoeveel je achter het laadscherm ziet.',
      'Voor een vaste buffer vul je minimaal 60 seconden in. Laat het veld leeg om deze optie uit te zetten.',
      'Kies Slim om eerder te starten zodra het laden snel genoeg gaat. Kies bij haperingen Altijd eerst de volle buffer. Open de speler opnieuw om te vergelijken.',
    ],
  ],
  'instelling-weergave': [
    [
      'categorieen',
      'Categorieën terugzetten',
      'Vink bij Hoofdcategorieën de groepen aan die je in het menu wilt zien. Controleer ook de subcategorieën en genres als een deel van het aanbod ontbreekt.',
    ],
    [
      'lijst',
      'Kaarten, lijst en paginagrootte',
      'Kies Kaarten om op posters te bladeren of Lijst om meerdere titels naast elkaar te vergelijken.',
      'Kies hoeveel resultaten tegelijk verschijnen. Schakel automatisch bijladen uit als je liever per pagina navigeert. Versies groeperen brengt uitgaven van dezelfde titel samen.',
    ],
    [
      'kaarten',
      'Informatie op de kaarten',
      'Kies de gegevens die je direct bij elke spot wilt zien. Verberg minder belangrijke details als de kaart op een klein scherm te vol wordt.',
    ],
    [
      'knoppen',
      'Paneelknoppen tonen',
      'Toon de minimaliseerknop om een paneel te kunnen inklappen. Zet de knop voor volledig scherm aan om één paneel groter te bekijken.',
    ],
  ],
  plugins: [
    [
      'plugins',
      'De geïnstalleerde plugins controleren',
      'Open Pluginbeheer → Overzicht. Controleer per regel de versie en status. Een geïnstalleerde plugin kan uitgeschakeld zijn.',
      'Kies Instellen om de opties van die plugin te openen. Controleer of de plugin actief is. Een ontbrekende functie kan ook bij Mijn pluginvoorkeuren verborgen zijn.',
    ],
    [
      'zip',
      'Een plugin installeren',
      'Kies onder Plugin installeren het vertrouwde zipbestand van de plugin. Bestaat de plugin al, dan wordt deze bijgewerkt met behoud van instellingen.',
      'Controleer na de installatie de status, vul de instellingen in en probeer de functie bij een passende spot.',
    ],
  ],
  pluginbeheer: [
    [
      'pluginexport',
      'Plugininstellingen veiligstellen',
      'Vul tweemaal een wachtwoord van minimaal acht tekens in en kies Instellingen exporteren. Bewaar bestand en wachtwoord apart.',
    ],
    [
      'pluginimport',
      'Een eerdere configuratie herstellen',
      'Selecteer bij Exportbestand de juiste kopie en vul het exportwachtwoord in. Kies Importeren en controleer daarna de instellingen van de betrokken plugins.',
    ],
    [
      'plugins',
      'Bijwerken, uitschakelen of verwijderen',
      'Controleer bij Bijwerken of er voor deze server een passende versie is. Vergelijk na de update de versie en controleer de gebeurtenissen van de plugin.',
      'Gebruik Uitschakelen om de functie tijdelijk stil te leggen. Lees bij Verwijderen de bevestiging en controleer eerst welke gebruikers en koppelingen afhankelijk zijn van de plugin.',
    ],
  ],
}

export const voorbeelden: Record<string, [string, string]> = {
  aanmelden: ['login', 'Aanmelden met je eigen account'],
  zoeken: ['filters', 'Zoekgebied, sortering en filters boven de spotlijst'],
  categorieen: ['filters', 'De filterbalk in het overzicht'],
  favorieten: ['filters', 'De knoppen Favorieten en Spotters'],
  wensen: ['wensen', 'Een film of serie zoeken of direct toevoegen'],
  meldingen: ['meldingen', 'Filteren op soort, leesstatus en zoekterm'],
  'instelling-achtergrond': ['achtergrond', 'Periode, vooraf laden en synchronisatie'],
  'instelling-detail': ['detail', 'Zichtbare gegevens en knoppen bij een spot'],
  'instelling-api-sleutels': ['sleutel', 'Naam en geldigheidsduur van een nieuwe sleutel'],
  'instelling-release': ['release', 'Voorkeur voor resolutie, codec en bestandsgrootte'],
  'instelling-posters': ['posters', 'Taal en TMDB-koppeling voor filminformatie'],
  'instelling-downloadmap': ['map', 'De tijdelijke map op de server'],
  'instelling-filters': ['profiel', 'Een persoonlijk zoekprofiel samenstellen'],
  'instelling-sabnzbd': ['sabnzbd', 'SABnzbd koppelen en de verbinding testen'],
  afspelen: ['ondertitels', 'Je standaardtaal bij Persoonlijke instellingen → Speler'],
}

export function Beeld({ beeld, kop }: { beeld: string; kop: string }) {
  const src = beelden['./beelden/' + beeld + '.png']
  return (
    <a className="doc-beeld" href={src} target="_blank" rel="noopener" title="Open de schermafbeelding op ware grootte">
      <img src={src} alt={kop} />
    </a>
  )
}
