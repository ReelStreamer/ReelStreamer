import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { BewaardeSter } from './BewaardeSter'
import { useBewaardeSpots } from './bewaardeSpots'

vi.mock('../api/client', () => ({
  api: { spotsBewaard: vi.fn(), spotBewaren: vi.fn() },
}))

function Overzicht() {
  const { data } = useBewaardeSpots()
  return <output>{data?.join(',')}</output>
}

it('werkt het open overzicht bij wanneer een spot wordt bewaard of verwijderd', async () => {
  let ids = ['andere-spot']
  vi.mocked(api.spotsBewaard).mockImplementation(() => Promise.resolve(ids))
  vi.mocked(api.spotBewaren).mockImplementation((id, bewaren) => {
    ids = bewaren ? [...ids, id] : ids.filter(huidig => huidig !== id)
    return Promise.resolve()
  })

  render(
    <QueryClientProvider client={new QueryClient()}>
      <Overzicht />
      <BewaardeSter messageId="proefspot" />
    </QueryClientProvider>,
  )

  const toevoegen = screen.getByRole('button', { name: 'Aan watchlist toevoegen' })
  await waitFor(() => expect(toevoegen).toBeEnabled())
  fireEvent.click(toevoegen)
  const verwijderen = await screen.findByRole('button', { name: 'Van watchlist verwijderen' })
  await waitFor(() => expect(verwijderen).toBeEnabled())
  expect(screen.getByRole('status')).toHaveTextContent('proefspot')

  fireEvent.click(verwijderen)
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^andere-spot$/))
  expect(api.spotBewaren).toHaveBeenNthCalledWith(1, 'proefspot', true)
  expect(api.spotBewaren).toHaveBeenNthCalledWith(2, 'proefspot', false)
})
