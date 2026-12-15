import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LayoutProvider } from '@/context/useLayoutContext'
import { STANDAARD_WEERGAVE, schrijfWeergave } from '@/views/spots/filterState/weergaveInstellingen'
import App from './App'

vi.mock('@/components/BackgroundAnimation', () => ({ default: () => null }))

const spot = {
  tag: '', spotterId: 'eva', messageId: 'een@test', titel: 'Eerste aflevering', poster: 'Eva',
  categorie: 0, subCats: ['z1'], grootte: 1024, datum: '2026-12-01',
}
const toegelaten = { accountsAan: true, aangemeld: true, rol: 'gebruiker', naam: 'Eva' }

function openApp(adres: string, aanmelding = toegelaten, nodig = false, extraAntwoorden: Record<string, unknown> = {}) {
  const berekenStijl = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => berekenStijl(element))
  const updates = new EventTarget()
  const sluiten = vi.fn()
  class TestEventSource extends EventTarget {
    override addEventListener = updates.addEventListener.bind(updates)
    close = sluiten
  }
  vi.stubGlobal('EventSource', TestEventSource)
  vi.stubGlobal('matchMedia', (media: string) => Object.assign(new EventTarget(), {
    matches: false, media, addListener: vi.fn(), removeListener: vi.fn(),
  }))
  const opslag = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (sleutel: string) => opslag.get(sleutel) ?? null,
    setItem: (sleutel: string, waarde: string) => opslag.set(sleutel, waarde),
    removeItem: (sleutel: string) => opslag.delete(sleutel),
  })
  const fetchMock = vi.fn((pad: string) => {
    const url = new URL(pad, 'http://localhost')
    if (url.pathname === '/api/spots') {
      const spots = url.searchParams.get('pagina') === '2'
        ? [{ ...spot, messageId: 'twee@test', titel: 'Tweede aflevering' }]
        : [spot]
      return Promise.resolve(Response.json({ totaal: 26, spots }))
    }
    const data: Record<string, unknown> = {
      '/api/aanmelden/status': aanmelding,
      '/api/instellen/status': { nodig, accountsAan: !nodig },
      '/api/health': { status: 'ok', versie: '1.2.3' },
      '/api/spots/aantallen': {},
      '/api/spots/series-aantallen': { uniek: 12, totaal: 26 },
      '/api/spots/bewaard': [],
      '/api/spots/info': [],
      '/api/plugins': [],
      '/api/plugins/acties': [],
      '/api/plugin/lokalemedia/overzicht': [],
      '/api/instellingen/sabnzbd': { aan: false },
      '/api/meldingen': { meldingen: [], totaal: 0, ongelezen: 0, perSoort: {} },
      ...extraAntwoorden,
    }
    return Promise.resolve(Object.hasOwn(data, url.pathname)
      ? Response.json(data[url.pathname])
      : new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const scherm = render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[adres]}><LayoutProvider><App /></LayoutProvider></MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...scherm, gebruiker: userEvent.setup(), updates, sluiten, fetchMock }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  document.documentElement.classList.remove('set-header-fixed', 'set-nav-dark', 'set-high-contrast-mode')
})

describe('ReelStreamer via de app-routes', () => {
  it('toont NZB, torrent en lokaal in één zoekopdracht en opent de torrentdetails', async () => {
    const { gebruiker } = openApp('/?q=aflevering', toegelaten, false, {
      '/api/plugin/lokalemedia/overzicht': [
        { soort: 'Series', pad: 'Lokale.aflevering.mkv', gewijzigd: '2026-12-10', grootte: 2048 },
      ],
      '/api/plugin/torznabsearch/zoeken': {
        resultaten: [{
          id: 'torrent-1', titel: 'Torrent aflevering', bron: 'Testindexer', grootte: null, seeders: 3,
          leechers: null, downloadUrl: 'magnet:?xt=urn:btih:example', datum: null,
        }],
        fouten: [],
      },
    })

    expect(await screen.findByRole('link', { name: 'Open Eerste aflevering' }, { timeout: 6000 })).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Bekijk Lokale aflevering' })).toBeVisible()
    const torrent = await screen.findByRole('link', { name: 'Open Torrent aflevering' })
    expect(torrent).toHaveAttribute('href', '/torznab-search?tekst=aflevering&torrent=Torrent+aflevering&bron=Testindexer')
    await gebruiker.click(screen.getByRole('button', { name: 'Toon als lijst' }))
    await gebruiker.click(await screen.findByRole('link', { name: 'Torrent aflevering' }))
    expect(await screen.findByRole('heading', { name: 'Torrent aflevering' }, { timeout: 5000 })).toBeVisible()
  }, 10_000)

  it('stuurt een afgemelde bezoeker van een beschermde route naar aanmelden', async () => {
    const { fetchMock } = openApp('/downloads', { ...toegelaten, aangemeld: false, naam: '', rol: '' })
    expect(await screen.findByRole('button', { name: /aanmelden/i }, { timeout: 5000 })).toBeVisible()
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/download')).toBe(false)
  })

  it('opent de installatie-assistent voordat de aanmelding klaar is', async () => {
    openApp('/', { ...toegelaten, aangemeld: false }, true)
    expect(await screen.findByRole('heading', { name: 'ReelStreamer instellen' })).toBeVisible()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  })

  it('bladert door series, herlaadt op sortering en wisselt van kaart naar lijst', async () => {
    schrijfWeergave({ ...STANDAARD_WEERGAVE, perPagina: 25, autoLaden: false })
    const { gebruiker, fetchMock } = openApp('/?categorie=series')
    const spotVerzoeken = () => fetchMock.mock.calls.flatMap(([pad]) => pad.startsWith('/api/spots?') ? [new URL(pad, 'http://localhost').searchParams] : [])

    expect(await screen.findByRole('link', { name: 'Open Eerste aflevering' }, { timeout: 6000 })).toBeVisible()
    await gebruiker.click(screen.getByRole('button', { name: 'Meer laden' }))
    expect(await screen.findByRole('link', { name: 'Open Tweede aflevering' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Eerste aflevering' })).toBeVisible()
    expect(spotVerzoeken().at(-1)?.get('pagina')).toBe('2')

    await gebruiker.selectOptions(screen.getByLabelText('Sorteren'), 'titel-asc')
    await waitFor(() => {
      const recent = spotVerzoeken().at(-1)
      expect(recent?.get('pagina')).toBe('1')
      expect(recent?.get('sorteer')).toBe('titel')
      expect(recent?.get('oplopend')).toBe('true')
      expect(recent?.get('sub')).toBe('z1')
    })
    await gebruiker.click(screen.getByRole('button', { name: 'Toon als lijst' }))
    expect(await screen.findByRole('link', { name: 'Eerste aflevering' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Tweede aflevering' })).not.toBeInTheDocument()
  })

  it('toont een aangekondigde update en sluit de serverstroom bij vertrek', async () => {
    const { updates, sluiten, gebruiker, unmount } = openApp('/downloads')
    expect(await screen.findByRole('heading', { name: 'Downloaded' }, { timeout: 5000 })).toBeVisible()
    await act(async () => {
      updates.dispatchEvent(new MessageEvent('server-update', { data: '{"nieuwsteVersie":"2.0.0"}' }))
      await Promise.resolve()
    })
    expect(await screen.findByText('Serverherstart aangekondigd.')).toBeVisible()
    await gebruiker.click(screen.getByRole('button', { name: 'Melding sluiten' }))
    expect(screen.queryByText('Serverherstart aangekondigd.')).not.toBeInTheDocument()
    unmount()
    expect(sluiten).toHaveBeenCalledOnce()
  })

  it('past vanuit het accountmenu de indeling aan en herstelt de standaard', async () => {
    const { gebruiker } = openApp('/downloads')
    await gebruiker.click(await screen.findByLabelText('Accountmenu openen', {}, { timeout: 5000 }))
    await gebruiker.click(screen.getByRole('button', { name: 'Indeling' }))
    const dialoog = within(await screen.findByRole('dialog'))
    const kopbalk = dialoog.getByLabelText('Kopbalk blijft bovenaan staan')
    const contrast = dialoog.getByLabelText('Hoog contrast')
    await gebruiker.click(kopbalk)
    await gebruiker.click(contrast)
    expect(document.documentElement).toHaveClass('set-header-fixed', 'set-high-contrast-mode')
    expect(contrast).toBeChecked()
    await gebruiker.click(dialoog.getByRole('button', { name: /Standaardinstellingen herstellen/ }))
    expect(kopbalk).not.toBeChecked()
    expect(document.documentElement).not.toHaveClass('set-high-contrast-mode')
  })
})
