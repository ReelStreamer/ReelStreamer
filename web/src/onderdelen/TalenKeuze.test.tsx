import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TalenKeuze } from './TalenKeuze'

describe('Talen kiezen', () => {
  it('toont bij "ned" alleen Nederlands', () => {
    render(<TalenKeuze id="talen" waarde="" wijzig={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Kies talen' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Taal zoeken' }), { target: { value: 'ned' } })
    expect(screen.getByRole('button', { name: 'Nederlands' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Frans' })).toBeNull()
  })
  it('voegt een taal achteraan toe en haalt een gekozen taal weg', () => {
    const wijzig = vi.fn()
    render(<TalenKeuze id="talen" waarde="nl,en" wijzig={wijzig} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nederlands, Engels' }))
    fireEvent.click(screen.getByRole('button', { name: 'Frans' }))
    expect(wijzig).toHaveBeenLastCalledWith('nl,en,fr')
    fireEvent.click(screen.getByRole('button', { name: 'Engels' }))
    expect(wijzig).toHaveBeenLastCalledWith('nl')
  })
})
