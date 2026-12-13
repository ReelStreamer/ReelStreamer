// Per plugin: bijwerken met de versie die bij de server zit, opnieuw installeren, en automatisch bijwerken.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Table } from 'react-bootstrap'
import { haal } from '@/api/client'

type PluginUpdate = { id: string; meegeleverd: string | null; nieuwer: boolean; automatisch: boolean }

type PluginAanbod = { id: string; naam: string; versie: string; omschrijving: string }

export function BeschikbarePlugins() {
  const aanbod = useQuery({ queryKey: ['plugin-aanbod'], queryFn: () => haal<PluginAanbod[]>('/api/plugins/beschikbaar'), retry: false })
  const installeren = useMutation({
    mutationFn: (id: string) => haal<unknown>(`/api/plugins/${encodeURIComponent(id)}/bijwerken`, { method: 'POST' }),
    onSuccess: () => window.location.reload(),
  })
  if (aanbod.isError) return <p role="alert" className="mb-0">De lijst met beschikbare plugins kon niet worden geladen.</p>
  if (!Array.isArray(aanbod.data)) return <p role="status" className="mb-0">Plugins laden…</p>
  if (aanbod.data.length === 0) return <p className="mb-0">Alle meegeleverde plugins zijn geïnstalleerd.</p>
  return <>
    {installeren.isError && <p className="text-danger" role="alert">{installeren.error.message}</p>}
    <Table hover responsive className="align-middle mb-0">
      <thead><tr><th>Naam</th><th>Versie</th><th><span className="visually-hidden">Acties</span></th></tr></thead>
      <tbody>{aanbod.data.map(plugin => <tr key={plugin.id}>
        <td>{plugin.naam}<div className="small text-muted">{plugin.omschrijving}</div></td>
        <td>{plugin.versie}</td>
        <td className="text-end"><Button size="sm" variant="success" disabled={installeren.isPending} onClick={() => installeren.mutate(plugin.id)}>{installeren.isPending && installeren.variables === plugin.id ? 'Bezig…' : 'Installeren'}</Button></td>
      </tr>)}</tbody>
    </Table>
  </>
}

export function PluginBijwerken({ id, naam }: { id: string; naam: string }) {
  const cache = useQueryClient()
  const updates = useQuery({ queryKey: ['plugin-updates'], queryFn: () => haal<PluginUpdate[]>('/api/plugins/updates'), retry: false })
  const update = Array.isArray(updates.data) ? updates.data.find(u => u.id === id) : undefined
  const bijwerken = useMutation({
    mutationFn: () => haal<unknown>(`/api/plugins/${encodeURIComponent(id)}/bijwerken`, { method: 'POST' }),
    // Menu en knoppen lezen de pluginlijst bij het laden: ververs, dan klopt alles meteen.
    onSuccess: () => window.location.reload(),
  })
  const automatisch = useMutation({
    mutationFn: (aan: boolean) => haal<void>(`/api/plugins/${encodeURIComponent(id)}/automatisch`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aan }) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['plugin-updates'] }),
  })

  if (!update?.meegeleverd) return <span className="text-muted small">Niet bij deze server</span>
  return <div className="d-flex flex-wrap align-items-center gap-3">
    <Button size="sm" variant={update.nieuwer ? 'success' : 'outline-secondary'} disabled={bijwerken.isPending} onClick={() => bijwerken.mutate()}>
      {bijwerken.isPending ? 'Bezig…' : update.nieuwer ? `Bijwerken naar ${update.meegeleverd}` : 'Opnieuw installeren'}
    </Button>
    <Form.Check type="checkbox" id={`auto-${id}`} label="Automatisch" aria-label={`${naam} automatisch bijwerken`} checked={update.automatisch} disabled={automatisch.isPending} onChange={e => automatisch.mutate(e.target.checked)} />
    {(bijwerken.isError || automatisch.isError) && <span className="text-danger small" role="alert">{(bijwerken.error ?? automatisch.error)?.message}</span>}
  </div>
}
