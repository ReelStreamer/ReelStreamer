import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, test, vi } from 'vitest'
import TakenPaneel from './TakenPaneel'

afterEach(() => vi.unstubAllGlobals())

test('toont de taken en start er een', async () => {
  const taak = { id: 'games', naam: 'Games koppelen', aan: true, vanUur: 0, totUur: 0, bezig: false, gestopt: false, gedaan: 0, teGaan: 12, laatst: null, fout: null }
  const nep = vi.fn(async (_pad: string, init?: RequestInit) =>
    init?.method ? new Response(null, { status: 204 }) : new Response(JSON.stringify([taak])))
  vi.stubGlobal('fetch', nep)
  render(<QueryClientProvider client={new QueryClient()}><TakenPaneel /></QueryClientProvider>)

  await screen.findByText('Wacht · 12 te gaan')
  fireEvent.click(screen.getByRole('button', { name: 'Nu starten' }))

  await waitFor(() => expect(nep).toHaveBeenCalledWith('/api/instellingen/taken/games/start', expect.objectContaining({ method: 'POST' })))
})
