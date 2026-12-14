import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { naarStart, useAanmelding } from '@/onderdelen/aanmelding'
import Gebruikers from './index'

vi.mock('@/onderdelen/aanmelding', () => ({ useAanmelding: vi.fn(), naarStart: vi.fn() }))

function openGebruikers(rol: 'beheerder' | 'gebruiker' | null) {
  vi.mocked(useAanmelding).mockReturnValue({
    data: { accountsAan: rol !== null, rol, naam: 'Eva' },
  } as ReturnType<typeof useAanmelding>)
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={cache}><MemoryRouter><Gebruikers /></MemoryRouter></QueryClientProvider>)
  return userEvent.setup()
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Gebruikersbeheer', () => {
  it('verwijst naar registratie als accounts uitstaan', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    openGebruikers(null)

    expect(screen.getByRole('link', { name: 'Maak het eerste account' })).toHaveAttribute('href', '/auth/register')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('laat een reguliere gebruiker het eigen wachtwoord wijzigen', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const gebruiker = openGebruikers('gebruiker')

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    await gebruiker.type(screen.getByLabelText('Huidig wachtwoord'), 'oud-voorbeeld')
    await gebruiker.type(screen.getByLabelText('Nieuw wachtwoord'), 'nieuw-voorbeeld')
    await gebruiker.click(screen.getByRole('button', { name: 'Wachtwoord wijzigen' }))

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/ik/wachtwoord', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ oud: 'oud-voorbeeld', nieuw: 'nieuw-voorbeeld' }),
    }))
    await waitFor(() => expect(naarStart).toHaveBeenCalledWith('/auth/login'))
  })

  it('voegt als beheerder een account toe en ververst de lijst', async () => {
    const nieuw = { id: 2, naam: 'Sam', rol: 'gebruiker' }
    const accounts = [{ id: 1, naam: 'Eva', rol: 'beheerder' }]
    const fetchMock = vi.fn((_url: string, opties?: RequestInit) => {
      if (opties?.method !== 'POST') return Promise.resolve(Response.json(accounts))
      accounts.push(nieuw)
      return Promise.resolve(Response.json(nieuw))
    })
    vi.stubGlobal('fetch', fetchMock)
    const gebruiker = openGebruikers('beheerder')

    await screen.findByText('Eva')
    await gebruiker.type(screen.getByLabelText('Naam'), ' Sam ')
    await gebruiker.type(screen.getByLabelText('Wachtwoord (minimaal 10 tekens)'), 'voorbeeld-123')
    await gebruiker.click(screen.getByRole('button', { name: 'Toevoegen' }))

    expect(await screen.findByText('Gebruiker Sam is toegevoegd.')).toBeVisible()
    expect(await within(screen.getByRole('table')).findByText('Sam')).toBeVisible()
    expect(fetchMock).toHaveBeenCalledWith('/api/gebruikers', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ naam: 'Sam', wachtwoord: 'voorbeeld-123', rol: 'gebruiker' }),
    }))
  })

  it('toont een opslagfout in het wijzigingsvenster', async () => {
    const fetchMock = vi.fn((_url: string, opties?: RequestInit) => Promise.resolve(
      opties?.method === 'PUT'
        ? Response.json({ melding: 'Naam bestaat al.' }, { status: 409 })
        : Response.json([{ id: 2, naam: 'Sam', rol: 'gebruiker' }]),
    ))
    vi.stubGlobal('fetch', fetchMock)
    const gebruiker = openGebruikers('beheerder')

    await gebruiker.click(await screen.findByRole('button', { name: 'Wijzigen' }))
    const dialoog = within(await screen.findByRole('dialog'))
    await gebruiker.selectOptions(dialoog.getByLabelText('Rol'), 'beheerder')
    await gebruiker.click(dialoog.getByRole('button', { name: 'Opslaan' }))

    expect(await dialoog.findByRole('alert')).toHaveTextContent('Naam bestaat al.')
    expect(fetchMock).toHaveBeenCalledWith('/api/gebruikers/2', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ naam: 'Sam', rol: 'beheerder', wachtwoord: null }),
    }))
  })

  it('verwijdert een account pas na bevestiging', async () => {
    const accounts = [{ id: 2, naam: 'Sam', rol: 'gebruiker' }]
    const fetchMock = vi.fn((_url: string, opties?: RequestInit) => {
      if (opties?.method !== 'DELETE') return Promise.resolve(Response.json(accounts))
      accounts.pop()
      return Promise.resolve(new Response(null, { status: 204 }))
    })
    vi.stubGlobal('fetch', fetchMock)
    const gebruiker = openGebruikers('beheerder')

    await gebruiker.click(await screen.findByRole('button', { name: 'Verwijderen' }))
    const dialoog = within(await screen.findByRole('dialog'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await gebruiker.click(dialoog.getByRole('button', { name: 'Verwijderen' }))

    await waitFor(() => expect(screen.queryByText('Sam')).not.toBeInTheDocument())
    expect(fetchMock).toHaveBeenCalledWith('/api/gebruikers/2', expect.objectContaining({ method: 'DELETE' }))
  })
})
