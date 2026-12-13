import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BufferWachter } from './BufferWachter'
import { bewaarBufferSeconden, leesBufferSeconden } from './spelerWeergave'

const nepVideo = () => {
  const video = document.createElement('video')
  let geladen = 0
  Object.defineProperty(video, 'buffered', { get: () => ({ length: 1, start: () => 0, end: () => geladen }) })
  const play = vi.fn().mockResolvedValue(undefined)
  video.play = play
  video.pause = vi.fn()
  return { video, play, laad: (s: number) => { geladen = s; act(() => { video.dispatchEvent(new Event('progress')) }) } }
}

describe('BufferWachter', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('speelt pas af als de gevraagde voorraad geladen is', () => {
    const { video, play, laad } = nepVideo()
    render(<BufferWachter video={video} seconden={60} />)
    laad(30)
    expect(screen.getByRole('status')).toHaveTextContent('30 van 60 s')
    expect(play).not.toHaveBeenCalled()
    laad(61)
    expect(play).toHaveBeenCalledOnce()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('begint slim eerder als het laden sneller gaat dan het afspelen', () => {
    vi.useFakeTimers()
    const { video, play, laad } = nepVideo()
    render(<BufferWachter video={video} seconden={60} slim />)
    act(() => { vi.advanceTimersByTime(6000) })
    laad(12)
    expect(play).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('wacht slim op de volle buffer als het laden te langzaam gaat', () => {
    vi.useFakeTimers()
    const { video, play, laad } = nepVideo()
    render(<BufferWachter video={video} seconden={60} slim />)
    laad(5)
    act(() => { vi.advanceTimersByTime(15_000) })
    laad(12)
    expect(play).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('staat uit zonder keuze en houdt anders minimaal 60 seconden aan', () => {
    const waarden = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (sleutel: string) => waarden.get(sleutel) ?? null,
      setItem: (sleutel: string, waarde: string) => waarden.set(sleutel, waarde),
    } as unknown as Storage)
    expect(leesBufferSeconden()).toBe(0)
    bewaarBufferSeconden(10)
    expect(leesBufferSeconden()).toBe(60)
    bewaarBufferSeconden(0)
    expect(leesBufferSeconden()).toBe(0)
  })
})
