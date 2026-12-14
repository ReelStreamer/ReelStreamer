import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DownloadStatus } from '@/api/typen'
import DownloadedPagina from './index'

const speel = vi.hoisted(() => vi.fn())
vi.mock('@/onderdelen/muziek/context', () => ({ useMuziekspeler: () => ({ speel }) }))
vi.mock('@/onderdelen/pluginActies', () => ({ useSabIngebouwd: () => false }))
vi.mock('@/onderdelen/pluginVoorkeuren', () => ({ usePluginVoorkeuren: () => ({ data: undefined }) }))

function download(id: string, titel: string, fase: DownloadStatus['fase'], namen: string[] = []) {
  return {
    id, titel, spot: null, bytes: 2048, datum: '2026-12-01',
    status: { fase, procent: 50, melding: null, wachtwoordNodig: false, video: null, grootte: 2048 },
    bestanden: namen.map((naam, nr) => ({ nr, naam, grootte: 1024 })),
  }
}

function openDownloads(adres = '/downloads', verwijderenLukt = true) {
  const items = [
    download('film 1', 'Een film', 'klaar', ['Hoofdfilm.mkv', 'sample.mkv']),
    download('serie', 'Een serie', 'klaar', ['Aflevering.S01E02.mkv']),
    download('album', 'Een album', 'klaar', ['Eerste.flac', 'Tweede.mp3', 'Hoes.jpg']),
    download('archief', 'Extra materiaal', 'klaar', ['Extra.zip', 'Handleiding.pdf']),
    download('onbekend', 'Onbekend formaat', 'klaar', ['gegevens.dat']),
    download('actief', 'Bezig bestand', 'downloaden'),
    download('fout', 'Mislukt bestand', 'fout'),
  ]
  const fetchMock = vi.fn((_url: RequestInfo | URL, opties?: RequestInit) => Promise.resolve(
    opties?.method === 'DELETE'
      ? new Response(null, { status: verwijderenLukt ? 204 : 409 })
      : Response.json({ vrij: 4096, items }),
  ))
  vi.stubGlobal('fetch', fetchMock)
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const Locatie = () => {
    const locatie = useLocation()
    return <output aria-label="Adres">{locatie.pathname}{locatie.search}</output>
  }
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[adres]}><DownloadedPagina /><Locatie /></MemoryRouter>
    </QueryClientProvider>,
  )
  return { gebruiker: userEvent.setup(), fetchMock }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Gedownloade bestanden', () => {
  it('combineert zoeken met een soortfilter en verbergt samples', async () => {
    const { gebruiker } = openDownloads()
    expect(await screen.findByRole('heading', { name: 'Hoofdfilm' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'sample' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Onbekend formaat' })).toBeVisible()

    await gebruiker.click(screen.getByRole('button', { name: 'Series' }))
    expect(screen.getByRole('heading', { name: 'Aflevering.S01E02' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Hoofdfilm' })).not.toBeInTheDocument()
    const zoeken = screen.getByRole('searchbox', { name: 'Zoeken in downloads' })
    await gebruiker.type(zoeken, '  EEN SERIE  ')
    expect(screen.getByRole('heading', { name: 'Aflevering.S01E02' })).toBeVisible()
    await gebruiker.type(zoeken, 'onvindbaar')
    expect(screen.getByText('Geen passende downloads gevonden.')).toBeVisible()
  })

  it('geeft de gekozen videobestandsnaam door aan de speler', async () => {
    const { gebruiker } = openDownloads()
    await gebruiker.click(await screen.findByRole('button', { name: 'Afspelen: Hoofdfilm' }))

    const adres = new URL(screen.getByLabelText('Adres').textContent ?? '', 'http://localhost')
    expect(adres.pathname).toBe('/afspelen/film%201')
    expect(adres.searchParams.get('bestand')).toBe('Hoofdfilm.mkv')
    expect(adres.searchParams.get('titel')).toBe('Een film')
  })

  it('maakt een afspeellijst uit de audio van dezelfde download', async () => {
    const { gebruiker } = openDownloads()
    await gebruiker.click(await screen.findByRole('button', { name: 'Afspelen: Tweede' }))

    expect(speel).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ titel: 'Eerste', bestand: 'Eerste.flac' }),
      expect.objectContaining({ titel: 'Tweede', bestand: 'Tweede.mp3' }),
    ], 1)
  })

  it('respecteert annuleren en meldt een mislukte verwijdering vanuit de wachtrij', async () => {
    const bevestig = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const { gebruiker, fetchMock } = openDownloads('/downloads?tab=wachtrij', false)
    const stoppen = await screen.findByRole('button', { name: 'Stoppen' })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('Mislukt')).toBeVisible()

    await gebruiker.click(stoppen)
    expect(bevestig).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await gebruiker.click(stoppen)

    expect(await screen.findByRole('alert')).toHaveTextContent('Verwijderen is mislukt.')
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/download/actief', { method: 'DELETE' }))
  })
})
