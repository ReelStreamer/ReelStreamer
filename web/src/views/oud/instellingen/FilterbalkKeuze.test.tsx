import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FilterbalkKeuze } from './FilterbalkKeuze'

describe('Filterbalk per categorie', () => {
  it('zet alleen de knop van die categorie uit', () => {
    const wijzig = vi.fn()
    render(<FilterbalkKeuze verborgen={['muziek:Jaar']} wijzig={wijzig} />)
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
      'Alles', 'Films', 'Series', 'Muziek', 'Spellen', 'Apps', 'Boeken', 'Ero',
    ])
    fireEvent.click(screen.getByRole('tab', { name: 'Films' }))
    const films = within(screen.getByRole('tabpanel', { name: 'Films' }))
    fireEvent.click(films.getByRole('switch', { name: 'Jaar' }))
    expect(wijzig).toHaveBeenCalledWith(['muziek:Jaar', 'beeld:Jaar'])

    fireEvent.click(screen.getByRole('tab', { name: 'Muziek' }))
    expect(within(screen.getByRole('tabpanel', { name: 'Muziek' })).getByRole('switch', { name: 'Jaar' })).not.toBeChecked()
  })
})
