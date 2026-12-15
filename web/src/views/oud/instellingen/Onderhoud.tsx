import { vertaalTaal } from '@/taal'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { grootte } from '@/onderdelen/opmaak'

type Onderdeel = { items: number; bytes: number }
type Status = { spots: Onderdeel; afbeeldingen: Onderdeel }
const lees = async (): Promise<Status> => { const r = await fetch('/api/onderhoud/wissen'); if (!r.ok) throw new Error('Onderhoudsstatus kon niet worden opgehaald.') ; return r.json() as Promise<Status> }

export default function Onderhoud() {
  const cache = useQueryClient(); const status = useQuery({ queryKey: ['onderhoud', 'wissen'], queryFn: lees, retry: false })
  const [spots, zetSpots] = useState(false); const [afbeeldingen, zetAfbeeldingen] = useState(false); const [bevestiging, zetBevestiging] = useState(''); const [melding, zetMelding] = useState('')
  const wissen = useMutation({ mutationFn: async () => { const r = await fetch('/api/onderhoud/wissen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ onderdelen: [...(spots ? ['spots'] : []), ...(afbeeldingen ? ['afbeeldingen'] : [])], bevestiging }) }); if (!r.ok) throw new Error('Wissen is niet gelukt; controleer de bevestiging en probeer opnieuw.'); return r.json() as Promise<{ gewist: string[]; waarschuwing: string | null }> }, onSuccess: async v => { zetMelding(v.waarschuwing ?? 'Gekozen gegevens gewist.'); zetBevestiging(''); await cache.invalidateQueries({ queryKey: ['onderhoud', 'wissen'] }) }, onError: e => zetMelding(e instanceof Error ? e.message : 'Wissen is niet gelukt.') })
  if (status.isPending) return <p role="status">{vertaalTaal('auto.onderhoudsstatus_laden_9c613e8e')}</p>
  if (status.isError) return <p role="alert">{status.error.message} {vertaalTaal('auto.alleen_beheerders_hebben_toegang_497d46de')}</p>
  return <section aria-label={vertaalTaal('auto.cache_en_database_wissen_c8596026')} className="d-grid gap-3">
    <p>{vertaalTaal('auto.dit_verwijdert_alleen_de_aangevinkte_gegevens_downlo_a66b08ae')}</p>
    <label className="form-check"><input className="form-check-input" type="checkbox" checked={spots} onChange={e => zetSpots(e.target.checked)} /> {vertaalTaal('auto.spotdatabase_ed653c88')}{status.data.spots.items.toLocaleString('nl-NL')} {vertaalTaal('auto.spots_50d0c3d2')} {grootte(status.data.spots.bytes)})</label>
    <label className="form-check"><input className="form-check-input" type="checkbox" checked={afbeeldingen} onChange={e => zetAfbeeldingen(e.target.checked)} /> {vertaalTaal('auto.afbeeldingcache_10d9ec2c')}{status.data.afbeeldingen.items.toLocaleString('nl-NL')} {vertaalTaal('auto.bestanden_ac43150d')} {grootte(status.data.afbeeldingen.bytes)})</label>
    <label>{vertaalTaal('auto.typ_wissen_om_door_te_gaan_8cca8d75')}<input className="form-control" value={bevestiging} onChange={e => zetBevestiging(e.target.value)} /></label>
    {melding && <p role={wissen.isError ? "alert" : "status"}>{melding}</p>}
    <div><button className="btn btn-danger" type="button" disabled={(!spots && !afbeeldingen) || bevestiging !== 'WISSEN' || wissen.isPending} onClick={() => wissen.mutate()}>{wissen.isPending ? vertaalTaal('auto.wissen_234b16be') : vertaalTaal('auto.gekozen_gegevens_wissen_5841c047')}</button></div>
  </section>
}
