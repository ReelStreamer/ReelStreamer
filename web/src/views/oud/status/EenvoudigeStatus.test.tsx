import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import EenvoudigeStatus from './EenvoudigeStatus'

describe('Eenvoudige serverstatus', () => {
  it('toont dat de server draait en de versie', async () => {
    vi.spyOn(api, 'gezondheid').mockResolvedValue({ status: 'ok', versie: '1.2.3' })
    render(<QueryClientProvider client={new QueryClient()}><EenvoudigeStatus /></QueryClientProvider>)
    expect(await screen.findByText('Server draait')).toBeVisible()
    expect(screen.getByText('Versie 1.2.3')).toBeVisible()
  })
})
