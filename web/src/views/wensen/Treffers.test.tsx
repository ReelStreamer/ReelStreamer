import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import Treffers from './Treffers'

afterEach(() => vi.unstubAllGlobals())

test('toont de treffers als kaarten wanneer de spots ook kaarten zijn', async () => {
  const treffer = { tmdbId: 1, soort: 'film', titel: 'Joop', jaar: 1969, poster: null, omschrijving: '', releaseDatum: null, wensId: null, spot: null }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ treffers: [treffer] }))))

  const { container } = render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Treffers tekst="joop" stil kaarten /></MemoryRouter></QueryClientProvider>)

  await screen.findByRole('link', { name: 'Open Joop' })
  expect(container.querySelectorAll('.spotwand .spotkaart')).toHaveLength(1)
})
