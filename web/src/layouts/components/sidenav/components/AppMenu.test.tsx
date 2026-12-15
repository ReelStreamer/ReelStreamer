import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { menuItems } from '@/layouts/components/data'
import AppMenu from './AppMenu'

const menu = [
  { key: 'i', label: 'Instellingen', children: [
    { key: 'v', label: 'Verbindingen', url: '/instellingen' },
    { key: 'g', label: 'Geblokkeerd', url: '/instellingen?tab=geblokkeerd' },
  ] },
]

const actief = (adres: string) => {
  render(<MemoryRouter initialEntries={[adres]}><AppMenu menuItems={menu} openKeys={new Set(['i'])} /></MemoryRouter>)
  return screen.getAllByRole('link').filter((l) => l.classList.contains('active')).map((l) => l.textContent)
}

describe('Menu', () => {
  it('selecteert alleen het gekozen tabblad', () => {
    expect(actief('/instellingen?tab=geblokkeerd')).toEqual(['Geblokkeerd'])
  })

  it('selecteert Verbindingen op het adres zonder tabblad', () => {
    expect(actief('/instellingen')).toEqual(['Verbindingen'])
  })

  it('houdt Serverinstellingen geselecteerd op elk tabblad', async () => {
    render(<MemoryRouter initialEntries={['/instellingen?tab=meilisearch']}><AppMenu menuItems={menuItems} /></MemoryRouter>)
    expect(await screen.findByRole('link', { name: 'Serverinstellingen' })).toHaveClass('active')
  })

  it('klapt Werkruimte en Beheer onafhankelijk in en blijft resultaten in de menuzoeker tonen', () => {
    const toonMenu = (openKeys?: Set<string>) => (
      <MemoryRouter><AppMenu menuItems={menuItems} openKeys={openKeys} /></MemoryRouter>
    )
    const { rerender } = render(toonMenu())
    const werkruimte = screen.getByRole('button', { name: 'Werkruimte' })
    const beheer = screen.getByRole('button', { name: 'Beheer' })

    fireEvent.click(werkruimte)
    expect(werkruimte).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Wensenlijst' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pluginbeheer' })).toBeVisible()

    fireEvent.click(beheer)
    fireEvent.click(werkruimte)
    expect(screen.getByRole('link', { name: 'Wensenlijst' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Pluginbeheer' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Films' })).toBeVisible()

    rerender(toonMenu(new Set(['instellingen-plugins'])))
    expect(screen.getByRole('link', { name: 'Pluginbeheer' })).toBeVisible()
    rerender(toonMenu())
    expect(screen.getByRole('button', { name: 'Beheer' })).toHaveAttribute('aria-expanded', 'false')
  })
})
