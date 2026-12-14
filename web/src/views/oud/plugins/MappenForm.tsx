import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Table } from 'react-bootstrap'
import { api } from '@/api/client'
import MapDialoog from './MapDialoog'
import { leesRijen, rijNaam, schrijfRijen, SOORTEN, type Rij } from './mappen'

/** De mappen van de plugin Lokale media: toevoegen, bewerken en verwijderen, elk meteen opgeslagen. */
export default function MappenForm() {
  const cache = useQueryClient()
  const sleutel = ['plugin-instellingen', 'lokalemedia']
  const q = useQuery({ queryKey: sleutel, queryFn: () => api.pluginInstellingen('lokalemedia'), retry: false })
  // Welke map open staat: een regelnummer, of het aantal regels voor een nieuwe.
  const [open, setOpen] = useState<number | null>(null)
  const opslaan = useMutation({
    mutationFn: (rijen: Rij[]) => api.pluginInstellingenOpslaan('lokalemedia', schrijfRijen(rijen)),
    onSuccess: async () => {
      await Promise.all([cache.invalidateQueries({ queryKey: sleutel }), cache.invalidateQueries({ queryKey: ['lokaal-overzicht'] })])
      setOpen(null)
    },
  })

  if (q.isPending) return <p role="status">Mappen laden…</p>
  if (!q.data) return <Alert variant="info">Installeer eerst de plugin Lokale media.</Alert>
  const rijen = leesRijen(q.data.waarden)
  const openen = (nr: number) => { opslaan.reset(); setOpen(nr) }
  const nieuw = (): Rij => ({ soort: SOORTEN.find(([s]) => !rijen.some(r => r.soort === s))?.[0] ?? 'eigen', naam: '', map: '', streamen: true })

  return <div className="d-grid gap-3">
    {!rijen.length ? <p className="mb-0">Nog geen mappen.</p> : <Table responsive hover className="align-middle mb-0">
      <thead><tr><th>Naam</th><th>Map</th><th>Streamen</th><th><span className="visually-hidden">Acties</span></th></tr></thead>
      <tbody>{rijen.map((r, nr) => <tr key={rijNaam(r)}>
        <td>{rijNaam(r)}</td><td className="text-break">{r.map}</td>
        <td><Badge bg={r.streamen ? 'success' : 'secondary'}>{r.streamen ? 'Aan' : 'Uit'}</Badge></td>
        <td className="text-end text-nowrap">
          <Button size="sm" variant="outline-primary" className="me-2" aria-label={`${rijNaam(r)} bewerken`} onClick={() => openen(nr)}>Bewerken</Button>
          <Button size="sm" variant="outline-danger" aria-label={`${rijNaam(r)} verwijderen`} disabled={opslaan.isPending}
            onClick={() => { if (window.confirm(`"${rijNaam(r)}" verwijderen? De bestanden in de map blijven staan.`)) opslaan.mutate(rijen.filter((_, i) => i !== nr)) }}>Verwijderen</Button>
        </td>
      </tr>)}</tbody>
    </Table>}
    {opslaan.isError && open === null && <Alert variant="danger">{opslaan.error.message}</Alert>}
    <div><Button onClick={() => openen(rijen.length)}>Map toevoegen</Button></div>
    {open !== null && <MapDialoog begin={rijen[open] ?? nieuw()} anderen={rijen.filter((_, i) => i !== open)} bezig={opslaan.isPending} fout={opslaan.error?.message}
      bewaar={rij => opslaan.mutate(open < rijen.length ? rijen.map((r, i) => (i === open ? rij : r)) : [...rijen, rij])} sluit={() => setOpen(null)} />}
  </div>
}
