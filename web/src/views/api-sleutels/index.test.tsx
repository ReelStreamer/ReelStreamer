import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ApiSleutels from './index'
import type { Sleutel } from './dagen'

function openSleutels(accountsAan = true, sleutels: Sleutel[] = []) {
  const fetchMock = vi.fn((url: string, opties?: RequestInit) => {
    if (url === '/api/aanmelden/status') {
      return Promise.resolve(Response.json({ accountsAan, aangemeld: accountsAan, naam: 'Eva', rol: 'gebruiker' }))
    }
    if (opties?.method === 'POST') {
      return Promise.resolve(Response.json({ id: '1', naam: 'Woonkamer', sleutel: 'voorbeeld-nieuwe-waarde' }))
    }
    if (opties?.method === 'DELETE') {
      sleutels = sleutels.filter((sleutel) => url !== `/api/sleutels/${sleutel.id}`)
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    return Promise.resolve(Response.json(sleutels))
  })
  vi.stubGlobal('fetch', fetchMock)
  const cache = new QueryClient()
  render(<QueryClientProvider client={cache}><ApiSleutels /></QueryClientProvider>)
  return { fetchMock, gebruiker: userEvent.setup() }
}

afterEach(() => vi.unstubAllGlobals())

describe('API-sleutels', () => {
  it('vraagt zonder accounts geen sleutellijst op', async () => {
    const { fetchMock } = openSleutels(false)
    expect(await screen.findByText('Accounts staan uit, dus sleutels zijn niet nodig.')).toBeVisible()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('verstuurt de gekozen geldigheid en toont de nieuwe sleutel in een alleen-lezen veld', async () => {
    const { gebruiker, fetchMock } = openSleutels()
    expect(await screen.findByText('Je hebt nog geen sleutels.')).toBeVisible()
    await gebruiker.type(screen.getByLabelText('Naam van de sleutel'), 'Woonkamer')
    await gebruiker.selectOptions(screen.getByLabelText('Geldig'), '0')
    await gebruiker.click(screen.getByRole('button', { name: 'Sleutel maken' }))

    const veld = await screen.findByRole('textbox', { name: 'Nieuwe sleutel' })
    expect(veld).toHaveValue('voorbeeld-nieuwe-waarde')
    expect(veld).toHaveAttribute('readonly')
    expect(fetchMock).toHaveBeenCalledWith('/api/sleutels', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ naam: 'Woonkamer', dagen: 0 }),
    }))
  })

  it('toont alleen het opgeslagen achtervoegsel en vraagt bevestiging bij intrekken', async () => {
    const { gebruiker, fetchMock } = openSleutels(true, [
      { id: '1', naam: 'Woonkamer', einde: 'abcd', aangemaakt: '2025-01-01', verloopt: '2025-02-01' },
    ])
    const bevestig = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    expect(await screen.findByText('••••abcd')).toBeVisible()
    expect(screen.getByText('Verlopen')).toBeVisible()
    const intrekken = screen.getByRole('button', { name: 'Intrekken' })

    await gebruiker.click(intrekken)
    expect(bevestig).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls.some(([, opties]) => opties?.method === 'DELETE')).toBe(false)
    await gebruiker.click(intrekken)

    await waitFor(() => expect(screen.queryByText('••••abcd')).not.toBeInTheDocument())
    expect(fetchMock).toHaveBeenCalledWith('/api/sleutels/1', expect.objectContaining({ method: 'DELETE' }))
  })
})
