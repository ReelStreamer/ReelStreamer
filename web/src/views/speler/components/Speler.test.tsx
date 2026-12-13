import { fireEvent, render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../../../api/client'
import { Speler } from './Speler'

vi.mock('../../../api/client', () => ({ api: {
  downloadStatus: vi.fn(), ondertitels: vi.fn(), plugins: vi.fn(), streamUrl: vi.fn(() => '/api/stream/release-1'),
  mp4Url: vi.fn(() => '/api/stream/release-1/mp4'),
  downloadStreamUrl: vi.fn(() => '/api/download/release-1/stream'), downloadMp4Url: vi.fn(() => '/api/download/release-1/mp4?start=0'), nzb: vi.fn(), bibliotheek: vi.fn(() => Promise.resolve([])),
} }))
vi.mock('@/onderdelen/aanmelding', () => ({ useAanmelding: () => ({ data: { accountsAan: false, aangemeld: false, naam: null, rol: null } }) }))

describe('videospeler', () => {
  it('speelt af en verplaatst de afspeelpositie met sneltoetsen', async () => {
    vi.mocked(api.downloadStatus).mockResolvedValue({ fase: 'klaar', procent: 100, melding: null, wachtwoordNodig: false, video: 'film.mkv', grootte: 100 })
    vi.mocked(api.ondertitels).mockResolvedValue([])
    vi.mocked(api.plugins).mockResolvedValue([])
    vi.mocked(api.nzb).mockResolvedValue({ id: 'release-1', bestanden: [], video: 'film.mkv', wachtwoord: false })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = render(<QueryClientProvider client={client}><Speler releaseId="release-1" /></QueryClientProvider>)
    await waitFor(() => expect(container.querySelector('video')).not.toBeNull())
    const video = container.querySelector('video') as HTMLVideoElement
    await waitFor(() => expect(api.downloadStatus).toHaveBeenCalled())
    const play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(video, 'paused', { configurable: true, value: true })
    Object.defineProperty(video, 'play', { configurable: true, value: play })
    fireEvent.keyDown(window, { key: 'k' })
    expect(play).toHaveBeenCalledOnce()
    Object.defineProperty(video, 'currentTime', { configurable: true, writable: true, value: 20 })
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(video.currentTime).toBe(30)
  })

  it('probeert eerst de oorspronkelijke stream en schakelt bij een codec-fout over op MP4', async () => {
    vi.mocked(api.downloadStatus).mockResolvedValue(null as never)
    vi.mocked(api.ondertitels).mockResolvedValue([])
    vi.mocked(api.plugins).mockResolvedValue([])
    vi.mocked(api.nzb).mockResolvedValue({ id: 'release-1', bestanden: [], video: 'film.mkv', wachtwoord: false })
    const fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, body: { cancel: vi.fn() } })
    vi.stubGlobal('fetch', fetch)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = render(<QueryClientProvider client={client}><Speler releaseId="release-1" /></QueryClientProvider>)
    const video = await waitFor(() => {
      const element = container.querySelector<HTMLVideoElement>('video')
      if (!element) throw new Error('Videospeler wordt niet getoond.')
      return element
    })

    expect(video.getAttribute('src')).toBe('/api/stream/release-1')
    fireEvent.error(video)
    await waitFor(() => expect(api.mp4Url).toHaveBeenCalled())
    await waitFor(() => expect(container.querySelector('video')?.getAttribute('src')).toBe('/api/stream/release-1/mp4'))
    expect(fetch).toHaveBeenCalledWith('/api/stream/release-1', { headers: { Range: 'bytes=0-0' } })
  })
})
