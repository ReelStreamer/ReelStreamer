import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { lees, OndertitelBronnen } from './OndertitelBronnen'

describe('ondertitelbronnen', () => {
  it('zet ingeschakelde bronnen voorop in hun volgorde', () => {
    expect(lees('subdl, opensubtitles,onzin').map(b => [b.code, b.aan])).toEqual([['subdl', true], ['opensubtitles', true], ['subsource', false], ['bazarr', false]])
  })

  it('schrijft alleen de ingeschakelde bronnen terug', () => {
    const wijzig = vi.fn()
    render(<OndertitelBronnen waarde="subdl,opensubtitles" onChange={wijzig} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Subdl' }))
    expect(wijzig).toHaveBeenCalledWith('opensubtitles')
  })
})
