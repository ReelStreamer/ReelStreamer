import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import TorrentVideo from './TorrentVideo'
import type { TorrentTreffer } from './gegevens'

afterEach(() => vi.unstubAllGlobals())

it('biedt ingebouwde sporen aan en gebruikt bij online zoeken de gekozen aflevering en moviehash', async () => {
  const treffer: TorrentTreffer = {
    id: 'release', titel: 'Testserie.S01E01', bron: 'Indexer', downloadUrl: 'magnet:?xt=urn:btih:test',
    magnetUrl: null, grootte: 2048, seeders: 2, leechers: null, beschrijving: null, datum: null,
    imdbId: 'tt1234567', tmdbId: 123, soort: 'serie',
  }
  const fetchMock = vi.fn((pad: string) => {
    if (pad === '/api/aanmelden/status') return Promise.resolve(Response.json({ accountsAan: false, aangemeld: true }))
    if (pad.includes('/ondertitels/hash/0')) return Promise.resolve(Response.json({
      voltooid: true,
      sporen: [{ id: 'ingebouwd:1', taal: 'nl', label: 'Nederlands', url: '/api/plugin/torrreelstreamer/ondertitel/hash/0/ingebouwd/1' }],
    }))
    if (pad.endsWith('/moviehash/hash/0')) return Promise.resolve(Response.json({ hash: '0123456789abcdef' }))
    if (pad.includes('/ondertitels/zoek?')) return Promise.resolve(Response.json([{ id: 'os:123', naam: 'Aflevering', taal: 'nl' }]))
    if (pad.endsWith('/beschikbaar')) return Promise.resolve(new Response(null, { status: 200 }))
    return Promise.resolve(new Response(null, { status: 204 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  const { container } = render(<QueryClientProvider client={new QueryClient()}>
    <TorrentVideo bron="/stream" hash="hash" index={0} bestand="Testserie.S02E03.mkv" treffer={treffer} />
  </QueryClientProvider>)

  expect(await screen.findByRole('option', { name: 'Nederlands' })).toBeVisible()
  expect(container.querySelector('track')).toHaveAttribute('src', '/api/plugin/torrreelstreamer/ondertitel/hash/0/ingebouwd/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Zoek online ondertitels' }))
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Ondertitels' })).toHaveValue('online:os:123'))

  const aanvraag = fetchMock.mock.calls.find(([pad]) => pad.includes('/ondertitels/zoek?'))?.[0]
  const parameters = new URL(aanvraag!, 'http://localhost').searchParams
  expect(parameters.get('seizoen')).toBe('2')
  expect(parameters.get('aflevering')).toBe('3')
  expect(parameters.get('imdb')).toBe('tt1234567')
  expect(parameters.get('tmdb')).toBe('123')
  expect(parameters.get('hash')).toBe('0123456789abcdef')
  expect(parameters.get('release')).toBe('Testserie.S02E03.mkv')
})
