import { rondleiding } from './rondleiding'
import { praktijk, type Verdieping } from './praktijk'
import { keuzes } from './keuzes'
import { beheerpraktijk } from './beheerpraktijk'
import { Beeld, onderdelen, voorbeelden } from './illustraties'
import { isValidElement, type ReactNode } from 'react'
import { beheer, plugins, type Uitleg } from './beheer'
import { schermen } from './schermen'
import { stappen } from './instellingen'
import { PERSOONLIJKE_INSTELLINGEN_TABS, SERVER_INSTELLINGEN_TABS, type InstellingenTabOptie } from '../oud/instellingen/tabs'
import { Link } from 'react-router'

function platteTekst(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(platteTekst).join(' ')
  if (isValidElement<{ children?: ReactNode }>(node)) return platteTekst(node.props.children)
  return typeof node === 'string' ? node : ''
}

const basis = [
  {
    id: 'start',
    titel: 'Wat is ReelStreamer?',
    tekst: (
      <>
        <h3 className="h5">Wat kun je ermee doen?</h3>
        <ul>
          <li>Films en series kijken met ondertiteling en kiezen welke aflevering je wilt zien.</li>
          <li>Muziek luisteren en boeken en strips lezen.</li>
          <li>
            Met <strong>DDL (Direct Download)</strong> bestanden rechtstreeks op je apparaat opslaan.
          </li>
          <li>Favorieten bewaren en een melding krijgen zodra een titel op je wensenlijst beschikbaar is.</li>
        </ul>
        <p>Welke functies je ziet, hangt af van je account en de plugins die de beheerder heeft ingeschakeld.</p>
        <p className="d-print-none">
          <Link to="/documentatie/allespots">Bekijk de rondleiding van overzicht naar detail →</Link>
        </p>
        <p className="d-print-none">
          Direct naar de <Link to="/documentatie/videobalk">videospeler</Link>, <Link to="/documentatie/boekvenster">boekenlezer</Link> of{' '}
          <Link to="/documentatie/muziekbalk">muziekspeler</Link>.
        </p>
        <h3 className="h5">Je eerste film kijken</h3>
        <p>
          Open <Link to="/?categorie=beeld">Films</Link>. Elke vermelding heet een <strong>spot</strong>. Een spot beschrijft wat iemand heeft
          gedeeld. Van dezelfde film kunnen meerdere versies bestaan.
        </p>
        <ol>
          <li>Vul de titel in het zoekveld in. Weet je de titel niet precies? Probeer eerst één herkenbaar woord.</li>
          <li>Open een spot en controleer de titel, het jaar en de taal. Zo voorkom je dat je een andere verfilming kiest.</li>
          <li>
            Kies <strong>Afspelen</strong>. Wacht tot de speler de video heeft geladen.
          </li>
        </ol>
        <p>
          Wil je de film later kijken zonder opnieuw te zoeken? Markeer de spot als <strong>Favoriet</strong>. Is er nog geen spot? Zet de titel op je{' '}
          <Link to="/wensen">Wensenlijst</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'zoeken',
    titel: 'Films en afleveringen vinden',
    tekst: (
      <>
        <p>
          In <Link to="/">Alles</Link> doorzoek je alle zichtbare categorieën. Kies <Link to="/?categorie=series">Series</Link> als je een specifieke
          aflevering zoekt.
        </p>
        <ol>
          <li>
            Zoek op de naam van de serie. Zet <strong>Alleen series</strong> aan om elke serie één keer te zien.
          </li>
          <li>
            Zet die optie uit om afzonderlijke spots te bekijken. Zoek bijvoorbeeld naar <strong>S02E03</strong> voor seizoen 2, aflevering 3.
          </li>
          <li>
            Zet <strong>Samenvoegen</strong> uit om verschillende versies van dezelfde titel te vergelijken.
          </li>
        </ol>
        <h2 className="h5">Geen resultaat?</h2>
        <p>
          Verwijder een actief filter met het kruisje ernaast. Met <strong>Alles wissen</strong> verwijder je de gekozen subfilters. Controleer ook of{' '}
          <strong>Favorieten</strong> of <strong>Spotters</strong> nog aanstaat.
        </p>
      </>
    ),
  },
  {
    id: 'afspelen',
    titel: 'Afspelen en ondertiteling',
    tekst: (
      <>
        <ol>
          <li>Open een videospot. Bevat die meerdere afleveringen? Kies de gewenste aflevering als die apart wordt getoond.</li>
          <li>
            Kies <strong>Afspelen</strong>. Met de spatiebalk pauzeer je de video en speel je verder.
          </li>
          <li>
            Open <strong>CC</strong> en kies een beschikbare taal. Ontbreekt je taal? Probeer <strong>Meer → Ondertitels online zoeken</strong> als
            die optie beschikbaar is.
          </li>
        </ol>
        <p>
          In <Link to="/persoonlijke-instellingen">Persoonlijke instellingen</Link> kun je met <strong>Ondertitels standaard aan</strong> en{' '}
          <strong>Standaardtaal ondertitels</strong> je voorkeur vastleggen.
        </p>
        <h2 className="h5">De browser ondersteunt de video niet</h2>
        <p>
          Heb je VLC op dit apparaat? Kies dan <strong>Open in VLC</strong> als de speler die mogelijkheid biedt. Je kunt ook een andere versie van de
          titel proberen.
        </p>
      </>
    ),
  },
  {
    id: 'favorieten',
    titel: 'Favorieten en spotters',
    tekst: (
      <>
        <p>Bewaar een spot als je precies die versie wilt terugvinden. Volg een spotter als je vaker wilt zien wat die persoon deelt.</p>
        <ul>
          <li>
            <strong>Eén spot bewaren</strong> — Kies bij de spot <strong>Favoriet</strong>. Open daarna <Link to="/">Alles</Link> en zet het filter{' '}
            <strong>Favorieten</strong> aan.
          </li>
          <li>
            <strong>Een spotter volgen</strong> — Kies bij de naam <strong>Spotter als favoriet markeren</strong>. Met het filter{' '}
            <strong>Spotters</strong> zie je bijdragen van je favoriete spotters.
          </li>
        </ul>
        <p>Klik nogmaals op het actieve filter om weer alle resultaten te zien. Je favorieten blijven bewaard.</p>
      </>
    ),
  },
  {
    id: 'wensen',
    titel: 'Een titel op je wensenlijst zetten',
    tekst: (
      <>
        <p>
          De <Link to="/wensen">Wensenlijst</Link> laat je weten wanneer een film of serie beschikbaar komt. Hiervoor moet de plugin Wensenlijst
          actief zijn.
        </p>
        <ol>
          <li>
            Vul minstens twee tekens van de titel in en kies <strong>Zoeken</strong>.
          </li>
          <li>
            Controleer het jaar en of je een film of serie hebt gevonden. Kies <strong>Op wensenlijst</strong> bij de juiste titel.
          </li>
          <li>
            Geen passende treffer? Controleer de spelling en kies <strong>Zo toevoegen</strong> om de ingevoerde titel te gebruiken.
          </li>
          <li>
            Kijk bij <Link to="/meldingen">Meldingen</Link> of er een match is. Met <strong>Gevonden</strong> op je wensenlijst open je de
            bijbehorende spot.
          </li>
        </ol>
        <p>
          Wil je geen melding meer voor deze titel? Kies <strong>Verwijderen</strong> bij de wens en bevestig je keuze.
        </p>
      </>
    ),
  },
  {
    id: 'downloaden',
    titel: 'Bestanden op je apparaat opslaan',
    tekst: (
      <>
        <p>
          Met <strong>DDL (Direct Download)</strong> download je rechtstreeks vanuit ReelStreamer. Je kunt ook één aflevering uit een pakket opslaan.
        </p>
        <ol>
          <li>
            Kies <strong>DDL</strong> bij de spot en wacht tot de voortgang plaatsmaakt voor <strong>Opslaan</strong>.
          </li>
          <li>
            Bij één bestand klik je op <strong>Opslaan</strong>. Bij meerdere bestanden open je het menu met het aantal bestanden.
          </li>
          <li>
            Klik op een bestandsnaam voor één bestand. Vink voor meerdere bestanden de gewenste namen aan en kies <strong>Selectie</strong>. Kies{' '}
            <strong>Alles</strong> voor het volledige zipbestand.
          </li>
          <li>Open de downloads van je browser om het bestand terug te vinden. Pak een zipbestand uit voordat je de inhoud opent.</li>
        </ol>
        <p>
          Zie je <strong>DDL mislukt</strong>? Bekijk de melding bij de knop. Geef de titel van de spot en de foutmelding door aan je beheerder als
          het probleem terugkomt.
        </p>
      </>
    ),
  },
]

function instellingen(tabs: readonly InstellingenTabOptie[], pad: string): Uitleg[] {
  return tabs.map(([id, titel]) => ['instelling-' + id, titel, pad + '?tab=' + id, ...stappen[id]])
}

function hoofdstuk(groep: string, regels: Uitleg[]) {
  return regels.map(([id, titel, pad, ...regels]) => ({
    id,
    titel,
    groep,
    pad,
    trefwoorden: regels.join(' '),
    tekst: (
      <>
        <ol className="ps-3">
          {regels.map((regel) => (
            <li className="mb-2" key={regel}>
              {regel}
            </li>
          ))}
        </ol>
        {pad && (
          <Link className="d-print-none" to={pad}>
            Open {titel} →
          </Link>
        )}
      </>
    ),
  }))
}
const inhoud = [
  ...basis.map((item) => ({ ...item, groep: 'Aan de slag', pad: '', trefwoorden: platteTekst(item.tekst) })),
  ...hoofdstuk('Schermen en functies', schermen),
  ...hoofdstuk('Persoonlijke instellingen', instellingen(PERSOONLIJKE_INSTELLINGEN_TABS, '/persoonlijke-instellingen')),
  ...hoofdstuk('Beheer', beheer),
  ...hoofdstuk('Serverinstellingen', instellingen(SERVER_INSTELLINGEN_TABS, '/instellingen')),
  ...hoofdstuk('Plugins', plugins),
]
function metBeeld(item: (typeof inhoud)[number]) {
  const delen = onderdelen[item.id]
  const voorbeeld = voorbeelden[item.id]
  if (!delen && !voorbeeld) return item
  const tekst = delen ? (
    <>
      {delen.map(([beeld, kop, ...regels]) => (
        <div key={beeld} className="doc-deel">
          <h4 className="h5 mt-4">{kop}</h4>
          <Beeld beeld={beeld} kop={kop} />
          <ol className="ps-3">
            {regels.map((regel) => (
              <li className="mb-2" key={regel}>
                {regel}
              </li>
            ))}
          </ol>
        </div>
      ))}
      {item.pad && (
        <Link className="d-print-none" to={item.pad}>
          Open {item.titel} →
        </Link>
      )}
    </>
  ) : (
    <>
      <Beeld beeld={voorbeeld[0]} kop={voorbeeld[1]} />
      {item.tekst}
    </>
  )
  return { ...item, tekst, trefwoorden: platteTekst(tekst) + ' ' + (voorbeeld?.[1] ?? '') }
}
const extraBeelden: Record<string, string[]> = {
  'instelling-verbindingen': ['bandbreedte', 'steekproef'],
  'instelling-downloadmap': ['opruimen'],
  'instelling-wachtwoorden': ['', 'archief'],
}

function verdieping(id: string): Verdieping {
  if (id.startsWith('instelling-')) return keuzes[id.slice(11)]
  if (id.startsWith('plugin-')) return beheerpraktijk[id.slice(7)]
  return praktijk[id] ?? beheerpraktijk[id]
}

const hoofdstukken = inhoud.map(metBeeld).map((item) => {
  const [doel, vraag, antwoord, tweedeVraag, tweedeAntwoord] = verdieping(item.id)
  const tekst = (
    <>
      <p>{doel}</p>
      {item.tekst}
      {[
        [vraag, antwoord],
        [tweedeVraag, tweedeAntwoord],
      ].map(([kop, uitleg], i) => {
        const beeld = extraBeelden[item.id]?.[i]
        return (
          <div key={kop} className="doc-deel">
            <h4 className="h5 mt-4">{kop}</h4>
            {beeld && <Beeld beeld={beeld} kop={kop} />}
            <p>{uitleg}</p>
          </div>
        )
      })}
    </>
  )
  return { ...item, tekst, trefwoorden: [item.trefwoorden, ...verdieping(item.id)].join(' ') }
})
export const onderwerpen = [...hoofdstukken.slice(0, basis.length), ...rondleiding, ...hoofdstukken.slice(basis.length)]
export const groepen = [...new Set(onderwerpen.map((item) => item.groep))]
