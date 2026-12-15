import { vertaalTaal } from '@/taal'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from 'react-bootstrap'
import { haal } from '@/api/client'

export type Taak = {
  id: string; naam: string; aan: boolean; vanUur: number; totUur: number
  bezig: boolean; gestopt: boolean; gedaan: number; teGaan: number | null; laatst: string | null; fout: string | null
}
const sleutel = ['instellingen', 'taken']
const UREN = Array.from({ length: 24 }, (_, u) => u)

/** Alles wat de server herhaaldelijk doet, met aan/uit, de uren, nu starten en stoppen. */
export default function TakenPaneel() {
  const q = useQuery({ queryKey: sleutel, queryFn: () => haal<Taak[]>('/api/instellingen/taken'), retry: false, refetchInterval: 3000 })
  if (q.isError) return <Alert variant="danger">{vertaalTaal('auto.de_taken_konden_niet_worden_geladen_89158e19')}</Alert>
  if (!Array.isArray(q.data)) return null
  return <div className="mt-4">
    <h3 className="h6">{vertaalTaal('auto.geplande_taken_717fd702')}</h3>
    <p className="small text-muted">{vertaalTaal('auto.van_en_tot_gelijk_de_hele_dag_stoppen_geldt_tot_je_w_939964e7')}</p>
    <ul className="list-group">{q.data.map(t => <Rij key={t.id} taak={t} />)}</ul>
  </div>
}

function stand(t: Taak) {
  const delen = [t.bezig ? 'Bezig…' : t.gestopt ? 'Gestopt' : t.aan ? 'Wacht' : 'Uit']
  if (t.laatst) delen.push(`laatst ${new Date(t.laatst).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}`)
  if (t.gedaan > 0) delen.push(`${t.gedaan.toLocaleString('nl-NL')} gedaan`)
  if (t.teGaan !== null) delen.push(`${t.teGaan.toLocaleString('nl-NL')} te gaan`)
  return delen.join(' · ')
}

function Rij({ taak }: { taak: Taak }) {
  const cache = useQueryClient()
  const doe = useMutation({
    mutationFn: ([pad, init]: [string, RequestInit]) => haal<void>(`/api/instellingen/taken/${taak.id}${pad}`, init),
    onSettled: () => cache.invalidateQueries({ queryKey: sleutel }),
  })
  const zet = (w: Partial<Pick<Taak, 'aan' | 'vanUur' | 'totUur'>>) => doe.mutate(['', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ aan: taak.aan, vanUur: taak.vanUur, totUur: taak.totUur, ...w }),
  }])
  const uur = (label: string, waarde: number, veld: 'vanUur' | 'totUur') =>
    <select className="form-select form-select-sm w-auto" aria-label={vertaalTaal('auto.label_uur_van_naam_791f6b77', { label: label, naam: taak.naam })} value={waarde} onChange={e => zet({ [veld]: Number(e.target.value) })}>
      {UREN.map(u => <option key={u} value={u}>{u}:00</option>)}
    </select>

  return <li className="list-group-item d-flex flex-wrap align-items-center gap-2">
    <div className="form-check form-switch me-auto">
      <input className="form-check-input" type="checkbox" role="switch" id={`taak-${taak.id}`} checked={taak.aan} onChange={e => zet({ aan: e.target.checked })} />
      <label className="form-check-label" htmlFor={`taak-${taak.id}`}>{taak.naam}</label>
      <div className="small text-muted">{stand(taak)}</div>
      {(taak.fout || doe.error) && <div className="small text-danger" role="alert">{taak.fout ?? doe.error?.message}</div>}
    </div>
    {uur('Van', taak.vanUur, 'vanUur')}<span className="small">{vertaalTaal('auto.tot_a310d5f0')}</span>{uur('Tot', taak.totUur, 'totUur')}
    {taak.bezig
      ? <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => doe.mutate(['/stop', { method: 'POST' }])}>{vertaalTaal('auto.stoppen_7c3f0a30')}</button>
      : <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => doe.mutate(['/start', { method: 'POST' }])}>{vertaalTaal('auto.nu_starten_b13c11db')}</button>}
  </li>
}
