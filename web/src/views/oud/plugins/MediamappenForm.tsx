import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from 'react-bootstrap'
import { api } from '@/api/client'
import ExtraSoorten from './ExtraSoorten'

const VELDEN = [
  ['films', 'Filmmap', '/mnt/media/movies'],
  ['series', 'Seriemap', '/mnt/media/series'],
  ['muziek', 'Muziekmap', '/mnt/media/audio'],
  ['boeken', 'Boekenmap', ''],
  ['apps', 'Appsmap', ''],
  ['spellen', 'Spellenmap', ''],
  ['erotiek', 'Erotiekmap', ''],
] as const

/** De mappen van de plugin Lokale media, te bewerken onder Pluginbeheer. */
export default function MediamappenForm() {
  const cache = useQueryClient()
  const sleutel = ['plugin-instellingen', 'lokalemedia']
  const q = useQuery({ queryKey: sleutel, queryFn: () => api.pluginInstellingen('lokalemedia'), retry: false })
  const [gewijzigd, setGewijzigd] = useState<Record<string, string>>({})
  const opslaan = useMutation({
    mutationFn: (waarden: Record<string, string>) => api.pluginInstellingenOpslaan('lokalemedia', waarden),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: sleutel }); setGewijzigd({}) },
  })

  if (q.isPending) return <p role="status">Mediamappen laden…</p>
  if (!q.data) return <Alert variant="info">Installeer eerst de plugin Lokale media.</Alert>
  const waarde = (veld: string, standaard: string) => gewijzigd[veld] ?? String(q.data.waarden[veld] ?? standaard)
  const verzend = (e: FormEvent) => {
    e.preventDefault()
    opslaan.mutate({
      ...Object.fromEntries(VELDEN.map(([veld, , standaard]) => [veld, waarde(veld, standaard).trim()])),
      regels: waarde('regels', ''),
    })
  }

  return <form onSubmit={verzend} className="d-grid gap-3" style={{ maxWidth: '42rem' }}>
    {VELDEN.map(([veld, label, standaard]) => <label key={veld}>{label}
      <input className="form-control" value={waarde(veld, standaard)} required={standaard !== ''} placeholder={standaard === '' ? 'Leeg = niet gebruiken' : undefined} onChange={e => { opslaan.reset(); setGewijzigd({ ...gewijzigd, [veld]: e.target.value }) }} />
    </label>)}
    <ExtraSoorten waarde={waarde('regels', '')} onChange={regels => { opslaan.reset(); setGewijzigd({ ...gewijzigd, regels }) }} />
    <p className="small text-muted mb-0">Dit zijn mappen op de server. ReelStreamer moet er in mogen schrijven; draait hij als beveiligde Linux-dienst, dan moet een nieuwe map daar ook worden toegestaan.</p>
    {opslaan.isError && <Alert variant="danger">{opslaan.error.message}</Alert>}
    {opslaan.isSuccess && <Alert variant="success" role="status">Opgeslagen.</Alert>}
    <div><button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button></div>
  </form>
}
