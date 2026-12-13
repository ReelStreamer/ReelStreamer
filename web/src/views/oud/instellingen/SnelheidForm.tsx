import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { haal } from '@/api/client'

export type Snelheid = { maxDownload: number; maxUpload: number }
export const snelheidSleutel = ['instellingen', 'snelheid'] as const

export default function SnelheidForm() {
  const cache = useQueryClient()
  const q = useQuery({ queryKey: snelheidSleutel, queryFn: () => haal<Snelheid>('/api/instellingen/snelheid'), retry: false })
  const [download, setDownload] = useState<string>()
  const [upload, setUpload] = useState<string>()
  const opslaan = useMutation({
    mutationFn: (w: Snelheid) => haal<Snelheid>('/api/instellingen/snelheid', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(w) }),
    onSuccess: w => cache.setQueryData(snelheidSleutel, w),
  })
  if (!q.data) return <p role="status">{q.isError ? 'De snelheidslimiet kon niet worden geladen.' : 'Laden…'}</p>
  const waarden = { download: download ?? String(q.data.maxDownload), upload: upload ?? String(q.data.maxUpload) }
  const verzend = (e: FormEvent) => { e.preventDefault(); opslaan.mutate({ maxDownload: Number(waarden.download), maxUpload: Number(waarden.upload) }) }
  return <form onSubmit={verzend} className="d-grid gap-2">
    <p className="mb-0">Geldt voor de hele server. 0 betekent onbeperkt.</p>
    <label>Maximale downloadsnelheid (MB/s)<input className="form-control" type="number" min="0" max="1000" step="0.1" required value={waarden.download} onChange={e => setDownload(e.target.value)} /></label>
    <label>Maximale uploadsnelheid (MB/s)<input className="form-control" type="number" min="0" max="1000" step="0.1" required value={waarden.upload} onChange={e => setUpload(e.target.value)} /></label>
    <button className="btn btn-primary justify-self-start" type="submit" disabled={opslaan.isPending}>Opslaan</button>
    {opslaan.isSuccess && <p role="status" className="mb-0">Opgeslagen.</p>}
    {opslaan.isError && <p role="alert" className="text-danger mb-0">{opslaan.error.message}</p>}
  </form>
}
