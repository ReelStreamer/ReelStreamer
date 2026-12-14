import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SubKeuze } from './SubKeuze'

afterEach(cleanup)

describe('Subcategorie kiezen', () => {
  it('biedt de keuzes van de categorie aan en bewaart de code', () => {
    const wijzig = vi.fn()
    render(<SubKeuze slug="spellen" waarde="a0" wijzig={wijzig} />)
    expect(screen.queryByRole('option', { name: 'Windows' })).toBeNull()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'a1' } })
    expect(wijzig).toHaveBeenCalledWith('a0,a1')
    fireEvent.click(screen.getByRole('button', { name: /Windows/ }))
    expect(wijzig).toHaveBeenLastCalledWith('')
  })
})
