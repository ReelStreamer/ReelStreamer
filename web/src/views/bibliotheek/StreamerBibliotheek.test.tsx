import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { haal } from '@/api/client'
import StreamerBibliotheek from './StreamerBibliotheek'

const mocks = vi.hoisted(() => ({ haal: vi.fn() }))
vi.mock('@/api/client', async (importOriginal) => {
  const echt = await importOriginal<typeof import('@/api/client')>()
  return { ...echt, haal: mocks.haal }
})

const toon = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><StreamerBibliotheek id="jellystreamer" /></QueryClientProvider>)

describe('Streamerbibliotheek', () => {
  beforeEach(() => { vi.clearAllMocks() })
  it('laadt en toont de items van de plugin', async () => {
    vi.mocked(haal).mockResolvedValue([{ nzbId: 'abc', titel: 'Film', pad: 'Films/Film.strm', toegevoegd: '2026-12-01T10:00:00Z', automatisch: true }])
    toon()
    expect(await screen.findByText('Film')).toBeVisible()
    expect(haal).toHaveBeenCalledWith('/api/plugin/jellystreamer/items')
  })
  it('legt bij een lege lijst uit dat er niets hoeft', async () => {
    vi.mocked(haal).mockResolvedValue([])
    toon()
    expect(await screen.findByText(/hoeft hier niets te doen/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Streamadressen herstellen' })).toBeNull()
  })
})
