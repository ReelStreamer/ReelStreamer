import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Table } from 'react-bootstrap'
import { haal } from '@/api/client'

type Item = { nzbId: string; titel: string; pad: string; toegevoegd: string; automatisch: boolean }
export const streamers = new Set(['jellystreamer', 'embystreamer', 'kodistreamer', 'plexstreamer'])
const pad = (id: string, route: string) => `/api/plugin/${encodeURIComponent(id)}/${route}`

// De eigen bibliotheek van een streamerplugin, op de pagina van die plugin.
export default function StreamerBibliotheek({ id }: { id: string }) {
  const cache = useQueryClient()
  const items = useQuery({ queryKey: ['streamer-items', id], queryFn: () => haal<Item[]>(pad(id, 'items')), retry: false })
  const verversen = () => cache.invalidateQueries({ queryKey: ['streamer-items', id] })
  const actie = useMutation({ mutationFn: (route: string) => haal<{ melding?: string }>(pad(id, route), { method: 'POST' }), onSettled: verversen })
  const verwijderen = useMutation({ mutationFn: (itemId: string) => haal<void>(pad(id, `items/${encodeURIComponent(itemId)}`), { method: 'DELETE' }), onSettled: verversen })
  return <>
    {items.isPending && <p role="status">Bibliotheek laden…</p>}
    {items.isError && <Alert variant="warning">{items.error.message || 'De pluginbibliotheek kon niet worden geladen.'}</Alert>}
    {actie.isError && <Alert variant="danger">{actie.error.message}</Alert>}
    {actie.data?.melding && <Alert variant="success" role="status">{actie.data.melding}</Alert>}
    {verwijderen.isError && <Alert variant="danger">{verwijderen.error.message}</Alert>}
    {items.data && <>
      <div className="d-flex gap-2 mb-3">
        {items.data.length > 0 && <Button disabled={actie.isPending} onClick={() => actie.mutate('herstellen')}>Streamadressen herstellen</Button>}
        <Button variant="outline-secondary" disabled={actie.isPending} onClick={() => actie.mutate('test')}>Verbinding testen</Button>
      </div>
      {!items.data.length ? <p className="mb-0">Nog leeg. Je hoeft hier niets te doen: wat je met de knop van deze plugin bij een spot toevoegt, verschijnt hier.</p>
        : <Table responsive striped hover><thead><tr><th>Titel</th><th>Pad</th><th>Toegevoegd</th><th>Type</th><th></th></tr></thead><tbody>{items.data.map(item => <tr key={item.nzbId}><td>{item.titel}</td><td className="text-break">{item.pad}</td><td>{new Date(item.toegevoegd).toLocaleString('nl-NL')}</td><td>{item.automatisch ? 'Automatisch' : 'Zelf toegevoegd'}</td><td><Button size="sm" variant="outline-danger" disabled={verwijderen.isPending} onClick={() => verwijderen.mutate(item.nzbId)}>Verwijderen</Button></td></tr>)}</tbody></Table>}
    </>}
  </>
}
