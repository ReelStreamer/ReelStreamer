import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { PluginFormulier } from './PluginFormulier'

function openFormulier() {
  const client = new QueryClient()
  render(<QueryClientProvider client={client}>
    <PluginFormulier plugin={{
      id: 'voorbeeld',
      naam: 'Voorbeeld',
      versie: '1.0.0',
      programma: 'voorbeeld',
      instellingen: [{ sleutel: 'titel', label: 'Titel', soort: 'tekst', standaard: 'Oud' }],
    }} />
  </QueryClientProvider>)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('bewaart de laatst getypte waarde automatisch', async () => {
  let titel = 'Oud'
  vi.spyOn(api, 'pluginInstellingen').mockImplementation(async () => ({ waarden: { titel }, geheimen: {} }))
  const opslaan = vi.spyOn(api, 'pluginInstellingenOpslaan').mockImplementation(async (_, waarden) => {
    titel = String(waarden.titel)
  })
  openFormulier()
  const veld = await screen.findByRole('textbox', { name: 'Titel' })

  fireEvent.change(veld, { target: { value: 'Nieu' } })
  fireEvent.change(veld, { target: { value: 'Nieuw' } })

  expect(await screen.findByText('Instellingen opgeslagen.')).toBeVisible()
  expect(opslaan).toHaveBeenCalledExactlyOnceWith('voorbeeld', { titel: 'Nieuw' })
  expect(screen.queryByRole('button', { name: 'Opslaan' })).not.toBeInTheDocument()
})

it('bewaart een correctie die tijdens een openstaand opslagverzoek wordt getypt', async () => {
  let titel = 'Oud'
  let bevestig: () => void = () => {}
  vi.spyOn(api, 'pluginInstellingen').mockImplementation(async () => ({ waarden: { titel }, geheimen: {} }))
  const opslaan = vi.spyOn(api, 'pluginInstellingenOpslaan')
    .mockImplementationOnce(async (_, waarden) => new Promise<void>(resolve => {
      bevestig = () => {
        titel = String(waarden.titel)
        resolve()
      }
    }))
    .mockImplementation(async (_, waarden) => { titel = String(waarden.titel) })
  openFormulier()
  const veld = await screen.findByRole('textbox', { name: 'Titel' })

  fireEvent.change(veld, { target: { value: 'Nieuw' } })
  fireEvent.blur(veld)
  await waitFor(() => expect(opslaan).toHaveBeenCalledTimes(1))
  fireEvent.change(veld, { target: { value: 'Oud' } })
  await act(async () => bevestig())

  await waitFor(() => expect(opslaan).toHaveBeenLastCalledWith('voorbeeld', { titel: 'Oud' }))
  expect(veld).toHaveValue('Oud')
})
