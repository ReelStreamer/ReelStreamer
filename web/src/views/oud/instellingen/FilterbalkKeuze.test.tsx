import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FilterbalkKeuze } from './FilterbalkKeuze'

describe('Filterbalk per categorie', () => {
  it('zet alleen de knop van die categorie uit', () => {
    const wijzig = vi.fn()
    render(<FilterbalkKeuze verborgen={[]} wijzig={wijzig} />)
    fireEvent.click(screen.getAllByRole('switch', { name: 'Jaar' })[1])
    expect(wijzig).toHaveBeenCalledWith(['beeld:Jaar'])
  })
})
