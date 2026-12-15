import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import TorznabSearchPagina from '.'
import { bijbehorendeMetadata, type TorrentTreffer } from './gegevens'

afterEach(() => vi.unstubAllGlobals())

const treffer: TorrentTreffer = {
  id: 'release-1', titel: 'Open.Film.2024.1080p', bron: 'Indexer', downloadUrl: 'https://example.test/film.torrent',
  magnetUrl: null, grootte: 2048, seeders: 8, leechers: 2, beschrijving: 'Informatie van de bron.', datum: null,
}
const metadata = { titel: 'Open Film', jaar: 2024, poster: 'https://image.tmdb.org/t/p/w342/test.jpg', omschrijving: null }

test('opent een torrentkaart als detailpagina en keert terug naar dezelfde zoekresultaten', async () => {
  const fetch = vi.fn((pad: string, init?: RequestInit) => {
    if (pad.includes('/zoeken?')) return Promise.resolve(Response.json({ resultaten: [treffer], fouten: [] }))
    if (pad.includes('/metadata?')) return Promise.resolve(Response.json([metadata]))
    if (pad.endsWith('/toevoegen')) {
      expect(init?.body).toBe(JSON.stringify({ link: treffer.downloadUrl }))
      return Promise.resolve(Response.json({ hash: 'hash', titel: treffer.titel, bestanden: [{ index: 0, naam: 'film.mp4', grootte: 2048, contentType: 'video/mp4' }] }))
    }
    return Promise.resolve(new Response(null, { status: 200 }))
  })
  vi.stubGlobal('fetch', fetch)
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/torznab-search']}>
        <TorznabSearchPagina />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  fireEvent.change(screen.getByRole('searchbox', { name: 'Zoekterm' }), { target: { value: 'Open Film' } })
  fireEvent.click(screen.getByRole('button', { name: 'Zoeken' }))
  const kaart = await screen.findByRole('article')
  expect(container.querySelector('.spotwand .spotkaart')).toBe(kaart)
  fireEvent.click(within(kaart).getByRole('link', { name: `Open ${treffer.titel}` }))
  expect(await screen.findByRole('heading', { name: 'Open Film (2024)' })).toBeVisible()
  expect(screen.getByText('Informatie van de bron.')).toBeVisible()
  expect(container.querySelector('.detail-poster img')).toHaveAttribute('src', metadata.poster)
  fireEvent.click(screen.getByRole('button', { name: 'Afspelen' }))
  await screen.findByText('Stream stoppen')
  expect(container.querySelector('video')).toHaveAttribute('src', '/api/plugin/torrreelstreamer/stream/hash/0')
  fireEvent.click(screen.getByRole('link', { name: 'Sluiten' }))
  expect(await screen.findByRole('article')).toBeVisible()
  expect(screen.getByRole('searchbox')).toHaveValue('Open Film')
})

test('toont alleen een poster bij één overeenkomende titel met hetzelfde jaar', () => {
  expect(bijbehorendeMetadata(treffer.titel, [metadata])).toBe(metadata)
  expect(bijbehorendeMetadata('Other.Open.Film.2024.1080p', [metadata])).toBeUndefined()
  expect(bijbehorendeMetadata('Open.Film.1080p', [metadata])).toBeUndefined()
  expect(bijbehorendeMetadata('Open.Film.2023.1080p', [metadata])).toBeUndefined()
  expect(bijbehorendeMetadata(treffer.titel, [metadata, metadata])).toBeUndefined()
})
