import { act, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import useSleepbareTabvolgorde from './useSleepbareTabvolgorde'

const sortable = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('sortablejs', () => ({ default: { create: sortable.create } }))

beforeEach(() => {
  sortable.create.mockReset()
  sortable.create.mockReturnValue({ destroy: vi.fn() })
})

it('slaat de versleepte tabvolgorde op en ruimt de sleepactie op', () => {
  let volgorde = ['a', 'b']
  const bewaar = vi.fn((nieuw: string[]) => { volgorde = nieuw })
  const lees = () => volgorde
  const destroy = vi.fn()
  sortable.create.mockReturnValue({ destroy })

  function Proef() {
    const lijst = useRef<HTMLElement>(null)
    const tabs = useSleepbareTabvolgorde(lijst, 'proef', lees, bewaar)
    return <nav ref={lijst} aria-label="Proef">{tabs.map((tab) => <a key={tab} data-tab={tab}>{tab}</a>)}</nav>
  }

  const resultaat = render(<Proef />)
  const lijst = screen.getByRole('navigation', { name: 'Proef' })
  const item = lijst.children[0] as HTMLElement
  lijst.append(item)
  const opties = sortable.create.mock.calls[0][1] as unknown as {
    onEnd: (gebeurtenis: { item: HTMLElement; from: HTMLElement; oldIndex?: number; newIndex?: number }) => void
  }

  act(() => opties.onEnd({ item, from: lijst, oldIndex: 0, newIndex: 1 }))

  expect(bewaar).toHaveBeenCalledWith(['b', 'a'])
  expect([...lijst.children].map((kind) => kind.textContent)).toEqual(['b', 'a'])
  resultaat.unmount()
  expect(destroy).toHaveBeenCalledOnce()
})

it('leest de opgeslagen volgorde opnieuw als het opslagvak verandert', () => {
  let volgorde = ['a', 'b']
  const lees = () => volgorde

  function Proef({ opslag }: { opslag: string }) {
    const lijst = useRef<HTMLElement>(null)
    const tabs = useSleepbareTabvolgorde(lijst, opslag, lees, vi.fn())
    return <nav ref={lijst} aria-label="Proef">{tabs.map((tab) => <a key={tab} data-tab={tab}>{tab}</a>)}</nav>
  }

  const resultaat = render(<Proef opslag="eerste" />)
  volgorde = ['c', 'a']
  resultaat.rerender(<Proef opslag="tweede" />)

  expect([...screen.getByRole('navigation', { name: 'Proef' }).children].map((kind) => kind.textContent)).toEqual(['c', 'a'])
})
