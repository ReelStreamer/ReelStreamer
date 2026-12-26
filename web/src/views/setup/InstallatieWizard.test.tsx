import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InstallatieWizard from './InstallatieWizard'

const stapSleutel = 'reelstreamer-wizard-step'
const modusSleutel = 'reelstreamer-wizard-modus'
const achtergrond = { periodeDagen: 60, afbeeldingen: true, beschrijvingen: false, reacties: true, syncMinuten: 10 }
type Antwoorden = Record<string, () => Response>

function openWizard(stap = 0, antwoorden: Antwoorden = {}, beheerderNodig = false) {
  sessionStorage.setItem(stapSleutel, String(stap))
  const cache = new QueryClient()
  const routes: Antwoorden = {
    'GET /api/instellen/status': () => Response.json({ nodig: true, accountsAan: false, heeftGebruikers: false }),
    'GET /api/instellingen/achtergrond': () => Response.json(achtergrond),
    ...antwoorden,
  }
  const fetchMock = vi.fn((url: string, opties?: RequestInit) => {
    const route = `${opties?.method ?? 'GET'} ${url}`
    return Promise.resolve(routes[route]?.() ?? Response.json({ melding: `Onverwacht verzoek: ${route}` }, { status: 500 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<QueryClientProvider client={cache}><InstallatieWizard accountsVereist={beheerderNodig} beheerderNodig={beheerderNodig} /></QueryClientProvider>)
  return { gebruiker: userEvent.setup(), cache, fetchMock }
}

function ontvangenBody(fetchMock: ReturnType<typeof openWizard>['fetchMock'], methode: string, pad: string): unknown {
  const opties = fetchMock.mock.calls.find(([url, init]) => url === pad && init?.method === methode)?.[1]
  return typeof opties?.body === 'string' ? JSON.parse(opties.body) : undefined
}

const leegAntwoord = () => new Response(null, { status: 204 })
const verder = () => screen.getByRole('button', { name: 'Verder' })

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.removeItem(stapSleutel)
  sessionStorage.removeItem(modusSleutel)
  window.history.replaceState(null, '', window.location.pathname)
})

describe('InstallatieWizard', () => {
  it('verwijst plugins naar de gezamenlijke zip als de release geen losse zips heeft', async () => {
    const release = 'https://voorbeeld.test/'
    const { gebruiker } = openWizard(0, {
      'GET /api/health': () => Response.json({ versie: '2026.12.27' }),
      'GET https://api.github.com/repos/ReelStreamer/ReelStreamer/releases?per_page=20': () => Response.json([{
        tag_name: 'pc-v2026.12.27',
        assets: ['plugins-catalogus.json', 'plugins-2026.12.27.zip', 'reelstreamer-2026.12.27-win-x64.zip']
          .map(name => ({ name, size: 1048576, browser_download_url: release + name })),
      }]),
      [`GET ${release}plugins-catalogus.json`]: () => Response.json({ schemaVersie: 1, plugins: [
        { id: 'muziek', naam: 'Muziek', versie: '2026.12.27', bestand: 'plugin-muziek-2026.12.27.zip', sha256: 'abc' },
      ] }),
    })
    await gebruiker.click(screen.getByRole('button', { name: 'Instellingen importeren' }))
    expect(await screen.findByRole('link', { name: 'Muziek 2026.12.27' })).toHaveAttribute('href', `${release}plugins-2026.12.27.zip`)
  })

  it('voltooit de lokale installatie en wist de hervatstatus', async () => {
    const { gebruiker, cache } = openWizard(0, {
      'PUT /api/instellingen/achtergrond': leegAntwoord,
      'PUT /api/instellingen/downloadmap': leegAntwoord,
      'GET /api/plugins': () => Response.json([]),
      'POST /api/instellen/voltooien': leegAntwoord,
    })
    await gebruiker.click(screen.getByRole('button', { name: 'Nieuw instellen' }))
    await gebruiker.click(verder())
    await gebruiker.click(verder())
    const overslaan = () => screen.getByRole('button', { name: 'Overslaan' })
    await waitFor(() => expect(overslaan()).toBeEnabled())
    await gebruiker.click(overslaan())
    await screen.findByRole('heading', { name: 'Downloaden' })
    await gebruiker.click(overslaan())
    await screen.findByRole('heading', { name: 'Plugins' })
    await gebruiker.click(overslaan())

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '7')
    await gebruiker.click(screen.getByRole('button', { name: 'Naar ReelStreamer' }))
    await waitFor(() => expect(cache.getQueryData(['installatie-status'])).toEqual({ nodig: false, accountsAan: false }))
    expect(sessionStorage.getItem(stapSleutel)).toBeNull()
    expect(sessionStorage.getItem(modusSleutel)).toBeNull()
    expect(window.location.hash).toBe('#/')
  })

  it('maakt bij verplichte accounts de eerste beheerder aan en meldt die aan', async () => {
    const sessie = { naam: 'Eva', aangemeld: true, accountsAan: true, rol: 'beheerder' }
    const { gebruiker, cache, fetchMock } = openWizard(0, {
      'POST /api/gebruikers/eerste': () => Response.json(sessie),
      'POST /api/aanmelden': () => Response.json(sessie),
    }, true)
    const doorgaan = screen.getByRole('button', { name: 'Beheerder instellen en verder' })
    expect(doorgaan).toBeDisabled()
    await gebruiker.type(screen.getByLabelText(/^Beheerdersnaam/), ' Eva ')
    await gebruiker.type(screen.getByLabelText(/^Beheerderswachtwoord/), 'voorbeeld-123')
    await gebruiker.type(screen.getByLabelText(/^Installatiecode/), 'testcode')
    await gebruiker.click(doorgaan)

    expect(await screen.findByRole('heading', { name: 'Nieuwsserver' })).toBeVisible()
    expect(cache.getQueryData(['aanmelding'])).toEqual(sessie)
    const verzoek = fetchMock.mock.calls.find(([url]) => url === '/api/gebruikers/eerste')?.[1]
    expect(new Headers(verzoek?.headers).get('X-Installatiecode')).toBe('testcode')
    expect(ontvangenBody(fetchMock, 'POST', '/api/aanmelden')).toEqual({ naam: 'Eva', wachtwoord: 'voorbeeld-123' })
  })

  it('vereist een nieuwe nieuwsservertest nadat de verbinding is gewijzigd', async () => {
    const { gebruiker, fetchMock } = openWizard(2, {
      'POST /api/instellingen/verbindingen/test': () => Response.json({ ok: true, melding: 'Verbinding geslaagd.' }),
      'PUT /api/instellingen/verbindingen': leegAntwoord,
    })
    await gebruiker.type(screen.getByLabelText(/^Adres/), ' news.example.test ')
    const testen = screen.getByRole('button', { name: 'Test verbinding' })
    await gebruiker.click(testen)
    expect(await screen.findByText('Verbinding geslaagd.')).toBeVisible()
    await gebruiker.selectOptions(screen.getByLabelText(/^Maximaal aantal verbindingen/), '2')
    await gebruiker.click(verder())
    expect(await screen.findByText('Test eerst de nieuwsserver.')).toBeVisible()
    expect(ontvangenBody(fetchMock, 'PUT', '/api/instellingen/verbindingen')).toBeUndefined()

    await gebruiker.click(testen)
    await screen.findByText('Verbinding geslaagd.')
    await gebruiker.click(verder())
    expect(await screen.findByRole('heading', { name: 'Spots en cijfers' })).toBeVisible()
    expect(ontvangenBody(fetchMock, 'PUT', '/api/instellingen/verbindingen')).toMatchObject({
      host: 'news.example.test', poort: 563, ssl: true, maxVerbindingen: 2, syncVerbindingen: 1,
    })
  })

  it('bewaart de bestaande achtergrondopties met de nieuwe periode en geteste metadatasleutels', async () => {
    const { gebruiker, fetchMock } = openWizard(3, {
      'POST /api/instellingen/metadata/test': () => Response.json({ melding: 'TMDB werkt.' }),
      'POST /api/instellingen/metadata/cijfer-test': () => Response.json({ melding: 'MDBList werkt.' }),
      'PUT /api/instellingen/achtergrond': leegAntwoord,
      'PUT /api/instellingen/metadata': leegAntwoord,
    })
    const periode = screen.getByLabelText(/^Spots ophalen/)
    await waitFor(() => expect(periode).toHaveValue(60))
    await gebruiker.clear(periode)
    await gebruiker.type(screen.getByLabelText(/^TMDB-sleutel/), ' tmdb-test ')
    await gebruiker.type(screen.getByLabelText(/^MDBList-sleutel/), ' mdb-test ')
    await gebruiker.click(verder())
    expect(await screen.findByText(/^Test eerst de TMDB/)).toBeVisible()
    await gebruiker.click(screen.getByRole('button', { name: 'TMDB-sleutel testen' }))
    await screen.findByText('TMDB werkt.')
    await gebruiker.click(screen.getByRole('button', { name: 'MDBList-sleutel testen' }))
    await screen.findByText('MDBList werkt.')
    await gebruiker.click(verder())

    expect(await screen.findByRole('heading', { name: 'Downloaden' })).toBeVisible()
    expect(ontvangenBody(fetchMock, 'PUT', '/api/instellingen/achtergrond')).toEqual({ ...achtergrond, periodeDagen: null })
    expect(ontvangenBody(fetchMock, 'PUT', '/api/instellingen/metadata')).toMatchObject({
      aan: true, sleutel: 'tmdb-test', cijferSleutel: 'mdb-test',
    })
  })

  it('bewaart het downloadpad en SABnzbd pas nadat de verbinding is getest', async () => {
    const { gebruiker, fetchMock } = openWizard(4, {
      'POST /api/instellingen/sabnzbd/test': () => Response.json({ melding: 'OK' }),
      'PUT /api/instellingen/downloadmap': leegAntwoord,
      'PUT /api/instellingen/sabnzbd': leegAntwoord,
      'GET /api/plugins': () => Response.json([]),
    })
    await gebruiker.type(screen.getByLabelText(/^Downloadmap/), ' /srv/downloads ')
    await gebruiker.type(screen.getByLabelText(/^SABnzbd-adres/), 'http://sab.example.test:8080')
    expect(verder()).toBeDisabled()
    await gebruiker.type(screen.getByLabelText(/^SABnzbd API-sleutel/), 'sab-test')
    await gebruiker.click(screen.getByRole('button', { name: 'Test SABnzbd' }))
    expect(await screen.findByText('SABnzbd-verbinding geslaagd.')).toBeVisible()
    await gebruiker.click(verder())

    expect(await screen.findByRole('heading', { name: 'Plugins' })).toBeVisible()
    expect(ontvangenBody(fetchMock, 'PUT', '/api/instellingen/downloadmap')).toEqual({ map: '/srv/downloads' })
    expect(ontvangenBody(fetchMock, 'PUT', '/api/instellingen/sabnzbd')).toMatchObject({
      url: 'http://sab.example.test:8080', apiSleutel: 'sab-test', aan: true,
    })
  })

  it('installeert een gekozen plugin en bewaart alleen de gewijzigde opties', async () => {
    let geïnstalleerd = false
    const plugin = {
      id: 'voorbeeld',
      naam: 'Voorbeeldplugin',
      instellingen: [
        { sleutel: 'aan', label: 'Ingeschakeld', soort: 'aan' },
        { sleutel: 'modus', label: 'Modus', soort: 'keuze', keuzes: ['Standaard', 'Uitgebreid'] },
        { sleutel: 'limiet', label: 'Limiet', soort: 'getal', min: 1 },
        { sleutel: 'token', label: 'Token', soort: 'geheim' },
      ],
    }
    const { gebruiker, fetchMock } = openWizard(5, {
      'GET /api/plugins': () => Response.json(geïnstalleerd ? [plugin] : []),
      'POST /api/plugins': () => {
        geïnstalleerd = true
        return Response.json({ id: plugin.id })
      },
      'GET /api/plugins/voorbeeld/instellingen': () => Response.json({
        waarden: { aan: false, modus: 'Standaard', limiet: 8 },
        geheimen: { token: true },
      }),
      'PUT /api/plugins/voorbeeld/instellingen': leegAntwoord,
    })
    const zip = new File(['voorbeeld'], 'plugin.zip', { type: 'application/zip' })
    await gebruiker.upload(screen.getByLabelText(/^Pluginpakketten/), zip)
    await gebruiker.click(screen.getByRole('button', { name: 'Plugins installeren' }))

    expect(await screen.findByText('Voorbeeldplugin')).toBeVisible()
    expect(fetchMock).toHaveBeenCalledWith('/api/plugins', expect.objectContaining({ method: 'POST', body: zip }))
    expect(screen.getByLabelText(/^Token/)).toHaveAttribute('placeholder', '******')
    await gebruiker.click(screen.getByLabelText(/^Ingeschakeld/))
    await gebruiker.selectOptions(screen.getByLabelText(/^Modus/), 'Uitgebreid')
    fireEvent.change(screen.getByLabelText(/^Limiet/), { target: { value: '12' } })
    await gebruiker.click(verder())

    expect(await screen.findByRole('heading', { name: 'Klaar' })).toBeVisible()
    expect(ontvangenBody(fetchMock, 'PUT', '/api/plugins/voorbeeld/instellingen')).toEqual({
      aan: true, modus: 'Uitgebreid', limiet: 12,
    })
  })

  it('controleert een configuratiebestand en wacht op het bijbehorende pluginpakket', async () => {
    const { gebruiker, fetchMock } = openWizard(0, {
      'GET /api/health': () => Response.json({ versie: '1.2.3' }),
      'GET https://api.github.com/repos/ReelStreamer/ReelStreamer/releases?per_page=20': () => Response.json([]),
      'POST /api/instellen/test-json/voorbeeld': () => Response.json({
        gebruikersmodus: 'meerdere', nieuwsserver: true, metadata: false, downloadMap: true,
        sabnzbd: false, pluginZipAantal: 1, pluginZipNamen: ['voorbeeld.zip'],
      }),
    })
    await gebruiker.click(screen.getByRole('button', { name: 'Instellingen importeren' }))
    expect(await screen.findByText(/Voor deze serverversie \(pc-v1.2.3\)/)).toBeVisible()
    const bestand = new File(['{}'], 'inrichting.json', { type: 'application/json' })
    Object.defineProperty(bestand, 'arrayBuffer', { value: () => Promise.resolve(new Uint8Array([123, 125]).buffer) })
    await gebruiker.upload(screen.getByLabelText(/^Instellingenbestand/), bestand)
    await gebruiker.click(screen.getByRole('button', { name: 'Bestand controleren' }))

    expect(await screen.findByText('Nieuwsserverinstellingen')).toBeVisible()
    expect(ontvangenBody(fetchMock, 'POST', '/api/instellen/test-json/voorbeeld')).toEqual({ bestand: 'e30=' })
    const importeertoets = screen.getByRole('button', { name: 'Instellingen importeren' })
    expect(importeertoets).toBeDisabled()
    const pluginveld = screen.getByLabelText('Plugin-ZIP’s voor inrichting.json')
    await gebruiker.upload(pluginveld, new File(['zip'], 'ander.zip', { type: 'application/zip' }))
    expect(importeertoets).toBeDisabled()
    await gebruiker.upload(pluginveld, new File(['zip'], 'Voorbeeld.zip', { type: 'application/zip' }))
    expect(importeertoets).toBeEnabled()
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/importeren'))).toBe(false)
  })
})
