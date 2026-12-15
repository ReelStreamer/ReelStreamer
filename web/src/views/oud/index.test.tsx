import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { zetVolgordeVan } from '@/helpers/volgorde'
import { leesWeergave } from '../spots/filterState/weergaveInstellingen'
import OudScherm from './index'

type Antwoord = (opties?: RequestInit) => Response
const json = (data: unknown): Antwoord => () => Response.json(data)
const leeg: Antwoord = () => new Response(null, { status: 204 })
const beheerder = { accountsAan: true, aangemeld: true, naam: 'Eva', rol: 'beheerder' }
const verbinding = {
  host: 'news.example.test', poort: 563, ssl: true, gebruiker: 'Eva', wachtwoordIngesteld: true,
  maxVerbindingen: 8, syncVerbindingen: 2, streamVerbindingen: 6, retentieJaren: null,
}

function openScherm(adres: string, extra: Record<string, Antwoord> = {}) {
  const antwoorden = {
    'GET /api/aanmelden/status': json(beheerder),
    'GET /api/health': json({ status: 'ok', versie: '1.2.3' }),
    'GET /api/plugins': json([]),
    'GET /api/plugins/status': json([]),
    'GET /api/plugins/acties': json([]),
    'GET /api/instellingen/sabnzbd': json({ aan: false, url: '', sleutelIngesteld: false }),
    ...extra,
  } as Record<string, Antwoord>
  const verzoek = vi.fn((url: string, opties?: RequestInit) => {
    const route = `${opties?.method ?? 'GET'} ${url}`
    return Promise.resolve(antwoorden[route]?.(opties) ?? Response.json({ melding: `Onverwacht verzoek: ${route}` }, { status: 500 }))
  })
  vi.stubGlobal('fetch', verzoek)
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={cache}><MemoryRouter initialEntries={[adres]}><OudScherm /></MemoryRouter></QueryClientProvider>)
  return { gebruiker: userEvent.setup(), verzoek }
}

afterEach(() => {
  vi.unstubAllGlobals()
  for (const balk of ['serverinstellingen', 'persoonlijk', 'plugins']) zetVolgordeVan(balk, [], beheerder.naam)
})

describe('Instellingen via het schermadres', () => {
  it.each([
    ['/instellingen', 'serverinstellingen', ['sabnzbd', 'posters', 'verbindingen'], 'Extra metadata'],
    ['/persoonlijke-instellingen', 'persoonlijk', ['weergave', 'speler'], 'Overzicht'],
  ] as const)('opent %s op de eerste zichtbare tab uit de opgeslagen volgorde', async (adres, balk, volgorde, naam) => {
    zetVolgordeVan(balk, [...volgorde], beheerder.naam)
    openScherm(adres)
    const navigatie = await screen.findByRole('navigation', { name: balk === 'persoonlijk' ? 'Persoonlijke instellingen' : 'Serverinstellingen' })
    const eerste = within(navigatie).getAllByRole('link')[0]
    expect(eerste).toHaveAccessibleName(naam)
    expect(eerste).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('region', { name: naam })).toBeVisible()
  })

  it('geeft een opgegeven tab voorrang op de opgeslagen volgorde', async () => {
    zetVolgordeVan('serverinstellingen', ['posters', 'verbindingen'], beheerder.naam)
    openScherm('/instellingen?tab=downloadmap')
    expect(await screen.findByRole('link', { name: 'Tijdelijke bestanden' })).toHaveAttribute('aria-current', 'page')
  })

  it('blokkeert serverinstellingen voor een regulier account', async () => {
    const { verzoek } = openScherm('/instellingen', {
      'GET /api/aanmelden/status': json({ ...beheerder, rol: 'gebruiker' }),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('alleen toegankelijk voor beheerders')
    expect(verzoek.mock.calls.some(([url]) => url.startsWith('/api/instellingen/'))).toBe(false)
  })

  it('stuurt een oude link naar persoonlijke instellingen door en bewaart de weergave', async () => {
    const { gebruiker } = openScherm('/instellingen?tab=weergave', {
      'GET /api/aanmelden/status': json({ ...beheerder, rol: 'gebruiker' }),
    })
    expect(await screen.findByRole('link', { name: 'Overzicht' })).toHaveAttribute('aria-current', 'page')
    await gebruiker.selectOptions(screen.getByLabelText(/^Standaardweergave/), 'lijst')
    await gebruiker.selectOptions(screen.getByLabelText(/^Aantal per pagina/), '100')
    expect(leesWeergave()).toMatchObject({ indeling: 'lijst', perPagina: 100 })
    await gebruiker.click(screen.getByRole('button', { name: 'Standaard herstellen' }))
    expect(leesWeergave()).toMatchObject({ indeling: 'kaarten', perPagina: 50 })
  })

  it('valideert de poort, test de verbinding en slaat zonder wachtwoordwijziging op', async () => {
    const { gebruiker, verzoek } = openScherm('/instellingen', {
      'GET /api/instellingen/verbindingen': json(verbinding),
      'GET /api/instellingen/controle': json({ aan: true, uur: 2, dagen: 7, dagGelijktijdigeControles: 2, nachtGelijktijdigeControles: 4 }),
      'GET /api/instellingen/snelheid': json({ downloadMbps: 0, uploadMbps: 0 }),
      'POST /api/instellingen/verbindingen/test': json({ ok: true, code: 200, melding: 'Test geslaagd.', ms: 12 }),
      'PUT /api/instellingen/verbindingen': leeg,
    })
    const poort = await screen.findByRole('spinbutton', { name: /^Poort/ })
    const test = screen.getByRole('button', { name: 'Test verbinding' })
    fireEvent.change(poort, { target: { value: '563.5' } })
    await gebruiker.click(test)
    expect(await screen.findByText('Vul een geheel getal in.')).toBeVisible()
    fireEvent.change(poort, { target: { value: '563' } })
    await gebruiker.click(test)
    expect(await screen.findByText(/Test geslaagd/)).toBeVisible()
    const formulier = test.closest('form')
    if (!formulier) throw new Error('Verbindingsformulier ontbreekt')
    await gebruiker.click(within(formulier).getByRole('button', { name: 'Opslaan' }))

    await waitFor(() => {
      const opslaan = verzoek.mock.calls.find(([url, opties]) => url === '/api/instellingen/verbindingen' && opties?.method === 'PUT')
      expect(opslaan?.[1]?.body).toContain('"wachtwoord":null')
    })
    expect(poort).toHaveValue(563)
  })

  it('herstelt de standaardmap en toont het bijgewerkte pad', async () => {
    const inhoud = { map: '/srv/eigen', eigenMap: true, standaardMap: '/srv/default' }
    const { gebruiker, verzoek } = openScherm('/instellingen?tab=downloadmap', {
      'GET /api/instellingen/downloadmap': json(inhoud),
      'PUT /api/instellingen/downloadmap': json({ ...inhoud, map: inhoud.standaardMap, eigenMap: false }),
      'GET /api/instellingen/opruimen': json({ leeftijdUren: 24 }),
    })
    expect(await screen.findByLabelText('Map op de server')).toHaveValue('/srv/eigen')
    await gebruiker.click(screen.getByRole('button', { name: 'Standaardmap gebruiken' }))

    await waitFor(() => expect(screen.getByLabelText('Map op de server')).toHaveValue('/srv/default'))
    expect(verzoek).toHaveBeenCalledWith('/api/instellingen/downloadmap', expect.objectContaining({ method: 'PUT', body: '{"wissen":true}' }))
  })

  it('beschermt opgeslagen wachtwoorden in de lijst tot de gebruiker ze toont', async () => {
    const { gebruiker } = openScherm('/instellingen?tab=wachtwoorden', {
      'GET /api/wachtwoorden': json([{ wachtwoord: 'voorbeeldwoord', afzender: null, bronnen: [], keren: 1 }]),
      'GET /api/instellingen/wachtwoorden': json({ aan: true, maxKandidaten: 5 }),
    })
    const toon = await screen.findByRole('button', { name: 'Wachtwoord tonen' })
    expect(screen.queryByText('voorbeeldwoord')).not.toBeInTheDocument()
    await gebruiker.click(toon)
    expect(screen.getByText('voorbeeldwoord')).toBeVisible()
    await gebruiker.click(screen.getByRole('button', { name: 'Wachtwoord verbergen' }))
    expect(screen.queryByText('voorbeeldwoord')).not.toBeInTheDocument()
  })
})

describe('Starttab in Pluginbeheer', () => {
  it.each([
    ['/plugins', 'Voorbeeld'],
    ['/plugins?tab=overzicht', 'Overzicht'],
    ['/plugins/ander', 'Andere plugin'],
  ])('opent %s met %s actief', async (adres, tab) => {
    zetVolgordeVan('plugins', ['verwijderd', 'voorbeeld', 'overzicht'], beheerder.naam)
    openScherm(adres, {
      'GET /api/plugins': json([
        { id: 'voorbeeld', naam: 'Voorbeeld', omschrijving: 'Eerste plugin', versie: '1.0' },
        { id: 'ander', naam: 'Andere plugin', omschrijving: 'Tweede plugin', versie: '2.0' },
      ]),
    })
    const balk = await screen.findByRole('navigation', { name: 'Plugins' })
    await waitFor(() => expect(within(balk).getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page'))
    expect(within(balk).getByRole('link', { name: 'Overzicht' })).toHaveAttribute('href', '#/plugins?tab=overzicht')
  })
})

describe('Serverstatus', () => {
  const dag = '2026-12-01'
  const meting = { periode: dag, gedownload: 2048, geserveerd: 1024, stream: 1024, download: 0, nzb: 0 }
  const regel = { begin: 1, eind: 2, soort: 'stream', nzbId: 'film 1', titel: 'Een film', gebruiker: 'Eva', bytes: 1024 }
  const spotStatus = { spots: 321, bezig: false, laatsteRonde: null, fout: null }

  it('toont resultaten naast een falend paneel en vernieuwt de status na synchronisatie', async () => {
    let bezig = false
    const { gebruiker, verzoek } = openScherm('/status', {
      'GET /api/instellingen/video-omzetting': () => new Response(null, { status: 500 }),
      'GET /api/spots/sync': () => Response.json({ ...spotStatus, bezig }),
      'POST /api/spots/sync': () => {
        bezig = true
        return Response.json({ ...spotStatus, bezig })
      },
      'GET /api/plugins/status': json([{ id: 'voorbeeld', draait: false, herstarts: 2, fout: 'Start mislukt' }]),
      'GET /api/beschikbaarheid': json([
        { nzbId: 'oud', compleet: false, percentage: 90, ontbrekend: 5, wanneer: '2026-11-01' },
        { nzbId: 'nieuw', compleet: true, percentage: 100, ontbrekend: 0, wanneer: dag },
      ]),
      'GET /api/verbruik/live': json({ meting: 1000, ontvangen: 0, verzonden: 0, meetreeks: 'een' }),
      'GET /api/verbruik/totalen?per=dag': json([meting]),
      'GET /api/verbruik?pagina=1&perPagina=20': json({ totaal: 21, items: [regel] }),
      'GET /api/verbruik?pagina=2&perPagina=20': json({ totaal: 21, items: [{ ...regel, titel: 'Andere film' }] }),
      'GET /api/logboek?aantal=200&': json([{ tijd: 1000, niveau: 'Warning', bron: 'Server', tekst: 'Een melding' }]),
    })
    expect(await screen.findByText('Versie 1.2.3')).toBeVisible()
    expect(screen.getByText('Gegevens konden niet worden geladen.')).toBeVisible()
    expect(screen.getByText('Start mislukt')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Compleet' })).toHaveAttribute('href', '#/nzb/nieuw')
    expect(screen.getByText('Een melding')).toBeVisible()

    await gebruiker.click(screen.getByRole('button', { name: 'Nu synchroniseren' }))
    expect(await screen.findByText('Synchronisatie bezig…')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Nu synchroniseren' })).toBeDisabled()
    expect(verzoek).toHaveBeenCalledWith('/api/spots/sync', expect.objectContaining({ method: 'POST' }))
    await gebruiker.click(screen.getByRole('button', { name: 'Volgende' }))
    expect(await screen.findByRole('link', { name: 'Andere film' })).toBeVisible()
    expect(screen.getByText('Pagina 2 van 2')).toBeVisible()
  })

  it('past de logboekfilters ook toe op de download', async () => {
    openScherm('/status', {
      'GET /api/instellingen/video-omzetting': json({ bericht: null, wanneer: null }),
      'GET /api/spots/sync': json(spotStatus),
      'GET /api/beschikbaarheid': json([]),
      'GET /api/verbruik/live': () => new Response(null, { status: 500 }),
      'GET /api/verbruik/totalen?per=dag': json([]),
      'GET /api/verbruik?pagina=1&perPagina=20': json({ totaal: 0, items: [] }),
      'GET /api/logboek?aantal=200&': json([]),
      'GET /api/logboek?aantal=200&niveau=Error': json([]),
      'GET /api/logboek?aantal=200&niveau=Error&minuten=15': json([]),
      'GET /api/logboek?aantal=200&niveau=Error&zoek=schijf&minuten=15': json([{ tijd: 1000, niveau: 'Error', bron: 'Server', tekst: 'Schijf vol' }]),
    })
    fireEvent.change(await screen.findByLabelText('Niveau'), { target: { value: 'Error' } })
    fireEvent.change(screen.getByLabelText('Periode'), { target: { value: '15' } })
    fireEvent.change(screen.getByRole('searchbox', { name: 'Zoeken in het logboek' }), { target: { value: ' schijf ' } })

    expect(await screen.findByText('Schijf vol')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Downloaden' })).toHaveAttribute('href', '/api/logboek/bestand?niveau=Error&zoek=schijf&minuten=15')
    expect(screen.getByText('Live verkeer kon niet worden geladen.')).toBeVisible()
  })
})

describe('Pluginbeheer', () => {
  const plugin = {
    id: 'voorbeeld', naam: 'Voorbeeldplugin', versie: '1.0', programma: 'voorbeeld',
    omschrijving: 'Testplugin', gebeurtenissen: ['spot'],
    instellingen: [
      { sleutel: 'modus', label: 'Modus', soort: 'keuze', keuzes: ['Standaard', 'Uitgebreid'], standaard: 'Standaard' },
      { sleutel: 'limiet', label: 'Limiet', soort: 'getal', min: 1, max: 10 },
      { sleutel: 'token', label: 'Token', soort: 'geheim' },
    ],
  }
  const status = { id: plugin.id, draait: true, ingeschakeld: true, herstarts: 1 }

  it('markeert afgewezen velden en bewaart na correctie alleen de gewijzigde opties', async () => {
    let limiet = 3
    const pad = '/api/plugins/voorbeeld/instellingen'
    const { gebruiker, verzoek } = openScherm('/plugins/voorbeeld', {
      'GET /api/plugins': json([plugin]),
      'GET /api/plugins/status': json([status]),
      [`GET ${pad}`]: () => Response.json({
        waarden: { modus: 'Standaard', limiet }, geheimen: { token: true },
      }),
      [`PUT ${pad}`]: (opties) => {
        if (typeof opties?.body !== 'string') return new Response(null, { status: 400 })
        const waarden = JSON.parse(opties.body) as { limiet: number }
        if (waarden.limiet === 4) {
          return Response.json({ melding: 'Controleer de instellingen.', fouten: { limiet: 'Kies een hogere limiet.' } }, { status: 400 })
        }
        limiet = waarden.limiet
        return leeg()
      },
    })
    const invoer = await screen.findByRole('spinbutton', { name: 'Limiet' })
    const opslaan = screen.getByRole('button', { name: 'Opslaan' })
    expect(opslaan).toBeDisabled()
    expect(screen.getByLabelText('Token')).toHaveAttribute('placeholder', '******')
    fireEvent.change(invoer, { target: { value: '4' } })
    await gebruiker.click(opslaan)
    expect(await screen.findByText('Kies een hogere limiet.')).toBeVisible()
    expect(invoer).toHaveAttribute('aria-invalid', 'true')

    fireEvent.change(invoer, { target: { value: '6' } })
    await gebruiker.click(opslaan)
    expect(await screen.findByText('Instellingen opgeslagen.')).toBeVisible()
    expect(invoer).toHaveAttribute('aria-invalid', 'false')
    expect(invoer).toHaveValue(6)
    expect(verzoek).toHaveBeenCalledWith(pad, expect.objectContaining({ method: 'PUT', body: '{"limiet":6}' }))
  })

  it('verwijdert standaard alleen de plugin nadat de beheerder bevestigt', async () => {
    let geïnstalleerd = true
    const { gebruiker, verzoek } = openScherm('/plugins', {
      'GET /api/plugins': () => Response.json(geïnstalleerd ? [plugin] : []),
      'GET /api/plugins/status': json([status]),
      'GET /api/plugins/beschikbaar': json([]),
      'GET /api/plugins/updates': json([]),
      'DELETE /api/plugins/voorbeeld': () => { geïnstalleerd = false; return leeg() },
    })
    await gebruiker.click(await screen.findByRole('button', { name: 'Voorbeeldplugin verwijderen' }))
    const dialoog = within(await screen.findByRole('dialog'))
    expect(dialoog.getByLabelText('Ook instellingen en gegevens wissen')).not.toBeChecked()
    expect(verzoek.mock.calls.some(([, opties]) => opties?.method === 'DELETE')).toBe(false)
    await gebruiker.click(dialoog.getByRole('button', { name: 'Plugin verwijderen' }))
    expect(await screen.findByText('Voorbeeldplugin verwijderd.')).toBeVisible()
    expect(await screen.findByText(/Nog geen plugins/)).toBeVisible()
    expect(verzoek).toHaveBeenCalledWith('/api/plugins/voorbeeld', expect.objectContaining({ method: 'DELETE' }))
  })
})
