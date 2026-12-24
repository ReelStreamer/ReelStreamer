import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router'
import { it, expect } from 'vitest'
import Documentatie from './index'
import { onderwerpen } from './onderwerpen'

it('opent elk onderwerp en toont alle hoofdstukken in de afdrukversie', () => {
  render(
    <MemoryRouter initialEntries={['/documentatie']}>
      <Routes>
        <Route path="/documentatie/:onderwerp?" element={<Documentatie />} />
        <Route path="/documentatie/alles" element={<Documentatie alles />} />
      </Routes>
    </MemoryRouter>,
  )
  for (const item of onderwerpen) {
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: item.titel } })
    fireEvent.click(screen.getByText(item.titel, { selector: 'nav a' }))
    expect(screen.getByRole('heading', { name: item.titel })).toBeTruthy()
  }
  fireEvent.click(screen.getByText('Volledige handleiding en pdf'))
  expect(document.querySelectorAll('.handleiding article')).toHaveLength(onderwerpen.length)
})

it('vindt ook antwoorden en gegevens uit de serverinstellingen', () => {
  render(
    <MemoryRouter initialEntries={['/documentatie']}>
      <Routes>
        <Route path="/documentatie/:onderwerp?" element={<Documentatie />} />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'steekproef nachtelijke' } })
  fireEvent.click(screen.getByRole('link', { name: 'NewsServer' }))
  expect(screen.getByRole('heading', { name: 'Wat controleert de nachtelijke taak precies?' })).toBeTruthy()
  expect(screen.getByAltText('Wat controleert de nachtelijke taak precies?').getAttribute('src')).toBeTruthy()
})

it('heeft voor elk scherm in de rondleiding een afbeelding en een geldige vervolgstap', () => {
  const ids = new Set(onderwerpen.map((o) => o.id))
  expect(ids.size).toBe(onderwerpen.length)
  for (const item of onderwerpen.filter((o) => ['Spelers en boekenlezer', 'Bovenbalk en account', 'Van overzicht naar detail'].includes(o.groep))) {
    const view = render(<MemoryRouter>{item.tekst}</MemoryRouter>)
    expect(view.getByRole('img').getAttribute('src')).toBeTruthy()
    const url = view.getByRole('link', { name: /Verder naar/ }).getAttribute('href')!
    expect(ids.has(url.split('/').pop()!)).toBe(true)
    view.unmount()
  }
})
