import { vertaalTaal } from '@/taal'
import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from 'react-bootstrap'
import { haal } from '@/api/client'

type Opruimen = { vanafProcent: number; bewaarUren: number; wisBijSluiten: boolean }
const sleutel = ['instellingen', 'opruimen']

export default function OpruimForm() {
  const q = useQuery({ queryKey: sleutel, queryFn: () => haal<Opruimen>('/api/instellingen/opruimen'), retry: false })
  if (typeof q.data?.vanafProcent !== 'number') return null
  return <Velden bron={q.data} />
}

function Velden({ bron }: { bron: Opruimen }) {
  const cache = useQueryClient()
  const hele = bron.bewaarUren > 0 && bron.bewaarUren % 24 === 0
  const [procent, setProcent] = useState(String(bron.vanafProcent))
  const [duur, setDuur] = useState(String(hele ? bron.bewaarUren / 24 : bron.bewaarUren))
  const [eenheid, setEenheid] = useState(hele ? 24 : 1)
  const [wisBijSluiten, setWisBijSluiten] = useState(bron.wisBijSluiten)
  const opslaan = useMutation({
    mutationFn: (w: Opruimen) => haal<Opruimen>('/api/instellingen/opruimen', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(w) }),
    onSuccess: w => cache.setQueryData(sleutel, w),
  })
  const verzend = (e: FormEvent) => { e.preventDefault(); opslaan.mutate({ vanafProcent: Number(procent), bewaarUren: Number(duur) * eenheid, wisBijSluiten }) }

  return <form onSubmit={verzend} onChange={() => opslaan.reset()} className="d-grid gap-2">
    <label>{vertaalTaal('auto.opruimen_als_de_schijf_voller_is_dan_0_uit_8396393a')}
      <input className="form-control" type="number" min={0} max={99} required value={procent} onChange={e => setProcent(e.target.value)} />
    </label>
    <label>{vertaalTaal('auto.downloads_bewaren_0_altijd_a7d10a1c')}
      <span className="input-group">
        <input className="form-control" type="number" min={0} max={eenheid === 24 ? 365 : 8760} required value={duur} onChange={e => setDuur(e.target.value)} />
        <select className="form-select" aria-label={vertaalTaal('auto.eenheid_van_de_bewaartijd_f992dc5e')} value={eenheid} onChange={e => setEenheid(Number(e.target.value))}>
          <option value={1}>{vertaalTaal('auto.uur_4e9633f7')}</option>
          <option value={24}>{vertaalTaal('auto.dagen_06c5e7d4')}</option>
        </select>
      </span>
    </label>
    <label className="form-check"><input className="form-check-input" type="checkbox" checked={wisBijSluiten} onChange={e => setWisBijSluiten(e.target.checked)} /> <span className="form-check-label">{vertaalTaal('auto.download_wissen_als_de_speler_wordt_gesloten_d20eb17b')}</span></label>
    <p className="small text-muted mb-0">{vertaalTaal('auto.wissen_is_definitief_lopende_downloads_en_bestanden__7df9ade6')}</p>
    {opslaan.isError && <Alert variant="danger">{opslaan.error.message}</Alert>}
    {opslaan.isSuccess && <Alert variant="success" role="status">{vertaalTaal('auto.opgeslagen_c3ca7124')}</Alert>}
    <div><button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{vertaalTaal('auto.opslaan_414388eb')}</button></div>
  </form>
}
