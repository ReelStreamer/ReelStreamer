// Per plugin: bijwerken met de versie die bij de server zit, opnieuw installeren, en automatisch bijwerken.
import { vertaalTaal } from '@/taal'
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
  if (aanbod.isError) return <p role="alert" className="mb-0">{vertaalTaal('auto.de_lijst_met_beschikbare_plugins_kon_niet_worden_gel_540cfcba')}</p>
  if (!Array.isArray(aanbod.data)) return <p role="status" className="mb-0">{vertaalTaal('auto.plugins_laden_97a5a5f5')}</p>
  if (aanbod.data.length === 0) return <p className="mb-0">{vertaalTaal('auto.alle_meegeleverde_plugins_zijn_geinstalleerd_0a09ef3f')}</p>
  return <>
    {installeren.isError && <p className="text-danger" role="alert">{installeren.error.message}</p>}
    <Table hover responsive className="align-middle mb-0">
      <thead><tr><th>{vertaalTaal('auto.naam_17c26a8a')}</th><th>{vertaalTaal('auto.versie_d2c6c3e1')}</th><th><span className="visually-hidden">{vertaalTaal('auto.acties_1d68bc7e')}</span></th></tr></thead>
      <tbody>{aanbod.data.map(plugin => <tr key={plugin.id}>
        <td>{plugin.naam}<div className="small text-muted">{plugin.omschrijving}</div></td>
        <td>{plugin.versie}</td>
        <td className="text-end"><Button size="sm" variant="success" disabled={installeren.isPending} onClick={() => installeren.mutate(plugin.id)}>{installeren.isPending && installeren.variables === plugin.id ? vertaalTaal('auto.bezig_b620d460') : vertaalTaal('auto.installeren_0fa1fbe8')}</Button></td>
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

  if (!update?.meegeleverd) return <span className="text-muted small">{vertaalTaal('auto.niet_bij_deze_server_1fae7d95')}</span>
  return <div className="d-flex flex-wrap align-items-center gap-3">
    <Button size="sm" variant={update.nieuwer ? "success" : "outline-secondary"} disabled={bijwerken.isPending} onClick={() => bijwerken.mutate()}>
      {bijwerken.isPending ? vertaalTaal('auto.bezig_b620d460') : update.nieuwer ? vertaalTaal('auto.bijwerken_naar_meegeleverd_173ebc6d', { meegeleverd: update.meegeleverd }) : vertaalTaal('auto.opnieuw_installeren_44031dcd')}
    </Button>
    <Form.Check type="checkbox" id={`auto-${id}`} label={vertaalTaal('auto.automatisch_d9c2c3a7')} aria-label={vertaalTaal('auto.naam_automatisch_bijwerken_983d99e1', { naam: naam })} checked={update.automatisch} disabled={automatisch.isPending} onChange={e => automatisch.mutate(e.target.checked)} />
    {(bijwerken.isError || automatisch.isError) && <span className="text-danger small" role="alert">{(bijwerken.error ?? automatisch.error)?.message}</span>}
  </div>
}
