import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import LiveStreams from './LiveStreams'

vi.mock('@/components/client-wrappers/ApexChartClient', () => ({ default: () => <div data-testid="grafiek" /> }))
afterEach(() => vi.unstubAllGlobals())

function toon(antwoorden: unknown[]) {
  let i = 0
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json(antwoorden[Math.min(i++, antwoorden.length - 1)]))))
  render(<QueryClientProvider client={new QueryClient()}><LiveStreams /></QueryClientProvider>)
}

it('toont per titel een eigen snelheid en grafiek', async () => {
  const film = { id: 'a', titel: 'Film X', begin: 1 }
  const serie = { id: 'b', titel: 'Serie Y', begin: 2 }
  toon([
    { meting: 1000, streams: [{ ...film, ontvangen: 0, verzonden: 0 }, { ...serie, ontvangen: 0, verzonden: 0 }] },
    { meting: 3000, streams: [{ ...film, ontvangen: 10_000_000, verzonden: 6_000_000 }, { ...serie, ontvangen: 0, verzonden: 2_000_000 }] },
  ])
  const regel = (await screen.findByText('Film X')).closest('li')!
  expect(await within(regel).findByText(/5 MB\/s/, undefined, { timeout: 4000 })).toBeVisible()
  expect(within(regel).getByText(/3 MB\/s/)).toBeVisible()
  expect(within(regel).getByTestId('grafiek')).toBeVisible()
  expect(within(screen.getByText('Serie Y').closest('li')!).getByText(/1 MB\/s/)).toBeVisible()
})

it('zegt het als er niets wordt gestreamd', async () => {
  toon([{ meting: 1000, streams: [] }])
  expect(await screen.findByText('Er wordt nu niets gestreamd.')).toBeVisible()
})
