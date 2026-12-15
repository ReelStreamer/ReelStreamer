import { vertaalTaal } from '@/taal'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Table } from 'react-bootstrap'
import { haal } from '@/api/client'

type Item = { nzbId: string; titel: string; pad: string; toegevoegd: string; automatisch: boolean }
export const streamers = new Set(['kodistreamer', 'plexstreamer'])
const pad = (id: string, route: string) => `/api/plugin/${encodeURIComponent(id)}/${route}`

// De eigen bibliotheek van een streamerplugin, op de pagina van die plugin.
export default function StreamerBibliotheek({ id }: { id: string }) {
  const cache = useQueryClient()
  const items = useQuery({ queryKey: ['streamer-items', id], queryFn: () => haal<Item[]>(pad(id, 'items')), retry: false })
  const verversen = () => cache.invalidateQueries({ queryKey: ['streamer-items', id] })
  const actie = useMutation({ mutationFn: (route: string) => haal<{ melding?: string }>(pad(id, route), { method: 'POST' }), onSettled: verversen })
  const verwijderen = useMutation({ mutationFn: (itemId: string) => haal<void>(pad(id, `items/${encodeURIComponent(itemId)}`), { method: 'DELETE' }), onSettled: verversen })
  return <>
    {items.isPending && <p role="status">{vertaalTaal('auto.bibliotheek_laden_c0cd2333')}</p>}
    {items.isError && <Alert variant="warning">{items.error.message || 'De pluginbibliotheek kon niet worden geladen.'}</Alert>}
    {actie.isError && <Alert variant="danger">{actie.error.message}</Alert>}
    {actie.data?.melding && <Alert variant="success" role="status">{actie.data.melding}</Alert>}
    {verwijderen.isError && <Alert variant="danger">{verwijderen.error.message}</Alert>}
    {items.data && <>
      <div className="d-flex gap-2 mb-3">
        {items.data.length > 0 && <Button disabled={actie.isPending} onClick={() => actie.mutate('herstellen')}>{vertaalTaal('auto.streamadressen_herstellen_67d40940')}</Button>}
        <Button variant="outline-secondary" disabled={actie.isPending} onClick={() => actie.mutate('test')}>{vertaalTaal('auto.verbinding_testen_6de30c02')}</Button>
      </div>
      {!items.data.length ? <p className="mb-0">{vertaalTaal('auto.nog_leeg_je_hoeft_hier_niets_te_doen_wat_je_met_de_k_892fa5f7')}</p>
        : <Table responsive striped hover><thead><tr><th>{vertaalTaal('auto.titel_09ea0d77')}</th><th>{vertaalTaal('auto.pad_be5aff4a')}</th><th>{vertaalTaal('auto.toegevoegd_8c1df7fc')}</th><th>{vertaalTaal('auto.type_d155d06d')}</th><th></th></tr></thead><tbody>{items.data.map(item => <tr key={item.nzbId}><td>{item.titel}</td><td className="text-break">{item.pad}</td><td>{new Date(item.toegevoegd).toLocaleString('nl-NL')}</td><td>{item.automatisch ? vertaalTaal('auto.automatisch_d9c2c3a7') : vertaalTaal('auto.zelf_toegevoegd_de62c2ff')}</td><td><Button size="sm" variant="outline-danger" disabled={verwijderen.isPending} onClick={() => verwijderen.mutate(item.nzbId)}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button></td></tr>)}</tbody></Table>}
    </>}
  </>
}
