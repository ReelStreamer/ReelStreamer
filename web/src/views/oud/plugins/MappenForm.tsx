import { vertaalTaal } from '@/taal'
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

  if (q.isPending) return <p role="status">{vertaalTaal('auto.mappen_laden_2553cab4')}</p>
  if (!q.data) return <Alert variant="info">{vertaalTaal('auto.installeer_eerst_de_plugin_lokale_media_fe7c3e2d')}</Alert>
  const rijen = leesRijen(q.data.waarden)
  const openen = (nr: number) => { opslaan.reset(); setOpen(nr) }
  const nieuw = (): Rij => ({ soort: SOORTEN.find(([s]) => !rijen.some(r => r.soort === s))?.[0] ?? 'eigen', naam: '', map: '', streamen: true })

  return <div className="d-grid gap-3">
    {!rijen.length ? <p className="mb-0">{vertaalTaal('auto.nog_geen_mappen_06d595e3')}</p> : <Table responsive hover className="align-middle mb-0">
      <thead><tr><th>{vertaalTaal('auto.naam_17c26a8a')}</th><th>{vertaalTaal('auto.map_44a7f051')}</th><th>{vertaalTaal('auto.streamen_82f2234a')}</th><th><span className="visually-hidden">{vertaalTaal('auto.acties_1d68bc7e')}</span></th></tr></thead>
      <tbody>{rijen.map((r, nr) => <tr key={rijNaam(r)}>
        <td>{rijNaam(r)}</td><td className="text-break">{r.map}</td>
        <td><Badge bg={r.streamen ? "success" : "secondary"}>{r.streamen ? vertaalTaal('auto.aan_99d06fbb') : vertaalTaal('auto.uit_af53f83d')}</Badge></td>
        <td className="text-end text-nowrap">
          <Button size="sm" variant="outline-primary" className="me-2" aria-label={vertaalTaal('auto.waarde1_bewerken_46e94cd1', { waarde1: rijNaam(r) })} onClick={() => openen(nr)}>{vertaalTaal('auto.bewerken_970b0aa8')}</Button>
          <Button size="sm" variant="outline-danger" aria-label={vertaalTaal('auto.waarde1_verwijderen_7ea377a3', { waarde1: rijNaam(r) })} disabled={opslaan.isPending}
            onClick={() => { if (window.confirm(vertaalTaal('auto.waarde1_verwijderen_de_bestanden_in_de_map_blijven_s_5db0ef8c', { waarde1: rijNaam(r) }))) opslaan.mutate(rijen.filter((_, i) => i !== nr)) }}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button>
        </td>
      </tr>)}</tbody>
    </Table>}
    {opslaan.isError && open === null && <Alert variant="danger">{opslaan.error.message}</Alert>}
    <div><Button onClick={() => openen(rijen.length)}>{vertaalTaal('auto.map_toevoegen_4100b2e1')}</Button></div>
    {open !== null && <MapDialoog begin={rijen[open] ?? nieuw()} anderen={rijen.filter((_, i) => i !== open)} bezig={opslaan.isPending} fout={opslaan.error?.message}
      bewaar={rij => opslaan.mutate(open < rijen.length ? rijen.map((r, i) => (i === open ? rij : r)) : [...rijen, rij])} sluit={() => setOpen(null)} />}
  </div>
}
