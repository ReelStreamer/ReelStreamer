import { vertaalTaal } from '@/taal'
import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { haal } from '@/api/client'

export type Transcode = { maxBitrateMBps: number }
export const transcodeSleutel = ['instellingen', 'transcode'] as const

export default function TranscodeForm() {
  const cache = useQueryClient()
  const q = useQuery({ queryKey: transcodeSleutel, queryFn: () => haal<Transcode>('/api/instellingen/transcode'), retry: false })
  const [bitrate, setBitrate] = useState<string>()
  const opslaan = useMutation({
    mutationFn: (w: Transcode) => haal<Transcode>('/api/instellingen/transcode', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(w) }),
    onSuccess: w => cache.setQueryData(transcodeSleutel, w),
  })
  if (!q.data) return <p role="status">{q.isError ? vertaalTaal('auto.de_transcode_instelling_kon_niet_worden_geladen_4ce9c416') : vertaalTaal('auto.laden_76b3f051')}</p>
  const waarde = bitrate ?? String(q.data.maxBitrateMBps)
  const verzend = (e: FormEvent) => { e.preventDefault(); opslaan.mutate({ maxBitrateMBps: Number(waarde) }) }
  return <form onSubmit={verzend} className="d-grid gap-2">
    <p className="mb-0">{vertaalTaal('auto.geldt_per_stream_0_betekent_onbeperkt_bij_een_limiet_ce08788b')}</p>
    <label>{vertaalTaal('auto.maximale_videobitrate_mb_s_1e42d00d')}<input className="form-control" type="number" min="0" max="1000" step="0.1" required value={waarde} onChange={e => setBitrate(e.target.value)} /></label>
    <button className="btn btn-primary justify-self-start" type="submit" disabled={opslaan.isPending}>{vertaalTaal('auto.opslaan_414388eb')}</button>
    {opslaan.isSuccess && <p role="status" className="mb-0">{vertaalTaal('auto.opgeslagen_b79010e2')}</p>}
    {opslaan.isError && <p role="alert" className="text-danger mb-0">{opslaan.error.message}</p>}
  </form>
}
