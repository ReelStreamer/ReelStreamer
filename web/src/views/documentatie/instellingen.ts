import type { InstellingenTab } from '../oud/instellingen/tabs'

export const stappen: Record<InstellingenTab, string[]> = {
  speler: [
    'Kies waar video opent. In de pagina houdt alles in één venster. Een nieuw tabblad laat de spot openstaan.',
    'Stel de grootte van de videospeler en boekenlezer en de doorzichtigheid van het laadscherm in.',
    'Kies Slim om eerder te starten bij een snelle verbinding. Hapert het beeld? Probeer eerst de volle buffer. Kies ook de standaardtaal en of ondertitels meteen aanstaan.',
  ],
  weergave: [
    'Vink hoofdgroepen en subcategorieën aan. Ontbreekt bijvoorbeeld Boeken in het menu? Controleer hier of de categorie zichtbaar is.',
    'Kies Kaarten voor posters of Lijst om meer titels tegelijk te zien. Stel het aantal per pagina en automatisch bijladen in.',
    'Kies welke informatie op kaarten en welke knoppen op panelen staan. Zet Versies groeperen uit om losse uitgaven te vergelijken.',
  ],
  detail: [
    'Kies Pagina of Pop-up. Pas bij een pop-up de doorzichtigheid van de achtergrond aan.',
    'Kies bij Tonen bij de spot en Knoppen bij de spot welke informatie en acties zichtbaar zijn. Zet de controle op Usenet-beschikbaarheid aan als je ontbrekende delen wilt zien.',
    'Open een spot om het resultaat te controleren. Deze wijzigingen worden direct op dit apparaat bewaard.',
  ],
  release: [
    'Stel een maximale resolutie in die je scherm aankan. Kies bijvoorbeeld H.264 als je speler moeite heeft met H.265 of AV1.',
    'Vul eventueel een maximale grootte in GB in. Laat het veld leeg voor geen bovengrens.',
    'Kies Opslaan. Vergelijk bij een titel met meerdere versies welke uitgave wordt gekozen.',
  ],
  filters: [
    'Geef een nieuw profiel een herkenbare naam, bijvoorbeeld Films vanaf 2020. Kies de categorie en vul een jaar of bereik in, bijvoorbeeld 2020-2025.',
    'Beperk de zoekopdracht eventueel tot een titel of spotter. Kies een minimumcijfer en sortering en bewaar het profiel.',
    'Kies Toepassen bij het profiel. Actief geeft aan welke combinatie je gebruikt. Verwijderen haalt het profiel uit de lijst.',
  ],
  pluginvoorkeuren: [
    'Zoek de gewenste plugin. Welke opties je ziet hangt af van de geïnstalleerde plugins.',
    'Kies bijvoorbeeld welke knoppen je wilt zien of welke ondertiteltalen je gebruikt. Controleer het resultaat bij een passende spot.',
    'Deze keuzes gelden voor je eigen account. Vraag de beheerder om hulp als de plugin ontbreekt.',
  ],
  'api-sleutels': [
    'Geef elke koppeling een eigen naam, bijvoorbeeld Jellyfin woonkamer. Kies een geldigheidsduur en klik op Sleutel maken.',
    'Kopieer de sleutel meteen naar de bedoelde app. Je kunt de volledige waarde later niet meer bekijken. Deel hem niet in een schermafbeelding.',
    'Controleer Dagen over. Plaats na Vernieuwen de nieuwe sleutel in de app. Trek ongebruikte sleutels in. Zonder accounts zijn sleutels niet nodig.',
  ],
  verbindingen: [
    'Kies je provider of vul de hostnaam en poort van je nieuwsserver in. Gebruik de SSL-instellingen van je provider en geef de verbinding een herkenbare bijnaam.',
    'Voer de accountgegevens van je provider in. Verdeel het toegestane aantal verbindingen over streamen, downloaden en andere taken.',
    'Kies Test verbinding en sla de gegevens op. Gebruik de snelheidstest bij traag laden. Controleer bij een fout eerst host, poort en account.',
  ],
  achtergrond: [
    'Kies hoeveel dagen je bij de eerste synchronisatie wilt ophalen. Een latere verhoging haalt oudere spots niet alsnog op. Alles kan bij de eerste synchronisatie veel tijd en opslag kosten.',
    'Kies welke afbeeldingen, beschrijvingen en reacties de server vooraf laadt. Dit kost schijfruimte en verbindingen. Vul een interval van 0 tot 1440 minuten in en kies Opslaan. Met 0 start je de synchronisatie alleen handmatig.',
    'Bekijk Geplande taken. Controleer de uren voor elke taak en gebruik Nu starten voor een eenmalige uitvoering. Met Stoppen onderbreek je de taak.',
  ],
  geblokkeerd: [
    'Zoek de naam van de spotter van wie je geen berichten meer ziet.',
    'Geef de juiste spotter vrij en ververs de spotlijst. Controleer ook de centrale blokkeerlijst als de naam nog ontbreekt.',
    'Controleer de gevolgen voor andere gebruikers voordat je een centrale lijst inschakelt.',
  ],
  wachtwoorden: [
    'Controleer of het wachtwoord voor het ingepakte bestand al in de lijst staat. Succesvol gebruikte archiefwachtwoorden kunnen hier automatisch verschijnen.',
    'Voeg het archiefwachtwoord toe en probeer de spot opnieuw. Gebruik hier geen wachtwoord van je account of nieuwsserver.',
  ],
  posters: [
    'Zet Posters en filminfo ophalen aan en kies de taal van de beschrijvingen.',
    'Vul je eigen TMDB API-sleutel in. Sla op en controleer de test. Test ook de sleutel van een aanvullende cijferdienst als je die gebruikt.',
    'Open een bekende film om poster en cast te controleren. Met Sleutel wissen verwijder je de ingestelde koppeling.',
  ],
  downloadmap: [
    'Controleer de vrije ruimte op de server. Houd rekening met zowel de download als het uitgepakte bestand.',
    'Vul bij Map op de server een pad in dat de server kan bereiken en kies Opslaan. Controleer bij een fout of de server in de map mag schrijven.',
    'Met Standaardmap gebruiken herstel je het oorspronkelijke pad. Controleer oude bestanden apart voordat je schijfruimte vrijmaakt.',
  ],
  updates: [
    'Kies Nu controleren. Vergelijk Huidige versie met Beschikbaar en lees de wijzigingen via de releaselink.',
    'Plan een rustig moment en kies Update nu installeren. Tijdens het opnieuw starten kunnen streams onderbroken worden.',
    'Controleer daarna de versie bij Server status. Wil je automatisch installeren? Schakel die optie in en sla op.',
  ],
  sabnzbd: [
    'Zet SABnzbd gebruiken aan en vul het adres in dat vanaf de ReelStreamer-server bereikbaar is.',
    'Kopieer de API-sleutel uit SABnzbd, sla op en kies Verbinding testen.',
    'Stuur vanuit een NZB een testopdracht en controleer de wachtrij in SABnzbd. Gebruik DDL als je rechtstreeks wilt downloaden.',
  ],
  proxy: [
    'Gebruik dit alleen als een eigen proxy verbindingen doorstuurt. Controleer bij Via of het getoonde adres echt van jouw proxy is.',
    'Kies Vertrouwen voor die proxy of voeg het precieze adres toe. Vermijd brede netwerkreeksen, omdat die ook andere computers vertrouwen geven.',
    'Controleer het herkende adres via de normale toegang. Adressen die bij het starten zijn vastgelegd, beheer je buiten dit scherm.',
  ],
  meenemen: [
    'Kies Exporteren, vul tweemaal een wachtwoord van minimaal acht tekens in en kies Instellingen exporteren. Bewaar bestand en wachtwoord afzonderlijk.',
    'Maak vóór herstel een nieuwe reservekopie. Kies bij Importeren het exportbestand en vul het bijbehorende wachtwoord in.',
    'Instellingen importeren overschrijft bestaande instellingen. Bevestig alleen als je die wilt vervangen. Test daarna de nieuwsserver en de gekoppelde diensten.',
  ],
  wensmeldingen: [
    'Schakel e-mail of Telegram in. Vul voor e-mail de SMTP-gegevens in en gebruik TLS volgens je provider.',
    'Vul voor Telegram het bot-token en de chat-id van de bedoelde ontvanger in. Bewaar het token privé.',
    'Kies Meldingsinstellingen opslaan. Gebruik Test e-mail of Test Telegram en controleer of het bericht bij de juiste ontvanger aankomt.',
  ],
  meilisearch: [
    'Gebruik Quicksearch als je ook bij typefouten resultaten wilt vinden. Vul het adres en de sleutel van de zoekdienst in.',
    'Controleer of de server al vaste waarden gebruikt. Die hebben voorrang op de velden in dit scherm.',
    'Controleer de verbinding en zoek een bekende titel. Als Quicksearch uitstaat of onbereikbaar is, gebruikt ReelStreamer de lokale zoekfunctie.',
  ],
  onderhoud: [
    'Controleer per onderdeel hoeveel bestanden of spots worden geraakt. Kies alleen de afbeeldingcache als je uitsluitend posters wilt opruimen.',
    'Het wissen van de spotdatabase verwijdert het lokale overzicht. Houd rekening met tijd om de gegevens opnieuw op te halen. Accounts en downloads blijven staan.',
    'Controleer de selectie vóór je WISSEN typt en Gekozen gegevens wissen kiest. Controleer na afloop de aantallen en synchroniseer zo nodig opnieuw.',
  ],
  streaming: [
    'Stel de maximale download- en uploadsnelheid in MB/s in. Dit geldt voor de hele server; 0 betekent onbeperkt.',
    'Stel de maximale videobitrate in MB/s in. De server zet dan alleen om als een bron boven die grens zit, en rekent de limiet als gemiddelde.',
    'Kies Opslaan. Een client krijgt nooit meer dan deze limieten, ongeacht het aantal gelijktijdige streams.',
  ],
}
