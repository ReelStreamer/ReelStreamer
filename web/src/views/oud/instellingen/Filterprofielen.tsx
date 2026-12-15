import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SubKeuze, subNaam } from './SubKeuze'
import { profielAdres, PROFIEL_CATEGORIEEN, type Profiel } from './profielAdres'

type Opslag = { actiefId: string | null; profielen: Profiel[] }
const standaard: Opslag = { actiefId: null, profielen: [] }
const pad = '/api/ik/filters'
async function lees(): Promise<Opslag> { const r = await fetch(pad); if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'Meld je aan om je persoonlijke zoekprofielen te beheren.' : 'Zoekprofielen konden niet worden geladen.'); return r.json() as Promise<Opslag> }
async function schrijf(v: Opslag): Promise<void> { const r = await fetch(pad, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }); if (!r.ok) throw new Error('Zoekprofielen opslaan mislukt.') }

export default function Filterprofielen() {
  const cache = useQueryClient()
  const query = useQuery({ queryKey: ['ik', 'filters'], queryFn: lees, retry: false })
  const [naam, zetNaam] = useState('')
  const [categorie, zetCategorie] = useState('')
  const [sub, zetSub] = useState('')
  const [poster, zetPoster] = useState('')
  const [veld, zetVeld] = useState('')
  const [jaar, zetJaar] = useState('')
  const [sorteer, zetSorteer] = useState('datum')
  const [oplopend, zetOplopend] = useState(false)
  const [minimumCijfer, zetMinimumCijfer] = useState('')
  const [fout, zetFout] = useState('')
  const opslaan = useMutation({ mutationFn: schrijf, onSuccess: async () => { await cache.invalidateQueries({ queryKey: ['ik', 'filters'] }); zetNaam(''); zetFout('') }, onError: e => zetFout(e instanceof Error ? e.message : 'Opslaan mislukt.') })
  const bron = query.data ?? standaard
  const bewaar = (profielen: Profiel[], actiefId = bron.actiefId) => opslaan.mutate({ actiefId, profielen })
  const nieuwProfiel = () => {
    if (!naam.trim() || bron.profielen.length >= 30) return
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
    const profiel: Profiel = { id, naam: naam.trim(), categorie: categorie ? Number(categorie) : null, sub: sub.trim() || null, poster: poster.trim() || null, veld: veld || null, jaar: jaar.trim() || null, sorteer: sorteer || null, oplopend, minimumCijfer: minimumCijfer ? Number(minimumCijfer) : null }
    bewaar([...bron.profielen, profiel], profiel.id)
  }
  const toepas = (p: Profiel) => {
    bewaar(bron.profielen, p.id)
    window.location.hash = profielAdres(p)
  }

  if (query.isPending) return <p role="status">{vertaalTaal('auto.zoekprofielen_laden_a85f5542')}</p>
  if (query.isError) return <p role="alert">{query.error.message}</p>
  return <section aria-label={vertaalTaal('auto.persoonlijke_zoekprofielen_a3bc400f')} className="d-grid gap-3">
    <p>{vertaalTaal('auto.bewaar_zoekfilters_voor_jezelf_een_profiel_wordt_toe_966627c6')}</p>
    {fout && <p role="alert">{fout}</p>}
    <div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>{vertaalTaal('auto.profiel_a02834d8')}</th><th>{vertaalTaal('auto.filters_0b3aa6ec')}</th><th>{vertaalTaal('auto.acties_1d68bc7e')}</th></tr></thead><tbody>
      {bron.profielen.map(p => <tr key={p.id}><td>{p.naam}{p.id === bron.actiefId && <span className="badge text-bg-primary ms-2">{vertaalTaal('auto.actief_3268dd8d')}</span>}</td><td>{[p.categorie == null ? null : PROFIEL_CATEGORIEEN[p.categorie]?.naam, ...(p.sub ?? '').split(',').filter(Boolean).map(c => subNaam(PROFIEL_CATEGORIEEN[p.categorie ?? -1]?.slug, c)), p.veld, p.jaar, p.sorteer, p.minimumCijfer == null ? null : vertaalTaal('auto.cijfer_minimumcijfer_ca5f377e', { minimumCijfer: p.minimumCijfer })].filter(Boolean).join(' · ') || 'Geen extra filter'}</td><td className="d-flex gap-2"><button className="btn btn-sm btn-primary" type="button" onClick={() => toepas(p)}>{vertaalTaal('auto.toepassen_de47f425')}</button><button className="btn btn-sm btn-outline-danger" type="button" onClick={() => bewaar(bron.profielen.filter(x => x.id !== p.id), bron.actiefId === p.id ? null : bron.actiefId)}>{vertaalTaal('auto.verwijderen_f69c8424')}</button></td></tr>)}
      {bron.profielen.length === 0 && <tr><td colSpan={3}>{vertaalTaal('auto.nog_geen_zoekprofielen_9cc1155b')}</td></tr>}
    </tbody></table></div>
    <h3 className="h5">{vertaalTaal('auto.nieuw_profiel_59d984a4')}</h3>
    <div className="row g-2">
      <label className="col-md-4">{vertaalTaal('auto.naam_17c26a8a')}<input className="form-control" value={naam} maxLength={60} onChange={e => zetNaam(e.target.value)} /></label>
      <label className="col-md-4">{vertaalTaal('auto.categorie_6c59dc2c')}<select className="form-select" value={categorie} onChange={e => { zetCategorie(e.target.value); zetSub('') }}><option value="">{vertaalTaal('auto.alle_44e25a93')}</option>{PROFIEL_CATEGORIEEN.map((c, nr) => <option key={c.slug} value={nr}>{c.naam}</option>)}</select></label>
      <div className="col-md-4"><SubKeuze slug={categorie ? PROFIEL_CATEGORIEEN[Number(categorie)].slug : undefined} waarde={sub} wijzig={zetSub} /></div>
      <label className="col-md-4">{vertaalTaal('auto.spotter_86d7e948')}<input className="form-control" value={poster} onChange={e => zetPoster(e.target.value)} /></label>
      <label className="col-md-4">{vertaalTaal('auto.zoeken_in_909cdf24')}<select className="form-select" value={veld} onChange={e => zetVeld(e.target.value)}><option value="">{vertaalTaal('auto.alles_50550ea0')}</option><option value="titel">{vertaalTaal('auto.titel_09ea0d77')}</option><option value="spotter">{vertaalTaal('auto.spotter_86d7e948')}</option></select></label>
      <label className="col-md-4">{vertaalTaal('auto.jaar_of_bereik_f9446f64')}<input className="form-control" value={jaar} placeholder={vertaalTaal('auto.2010_of_2005_2010_15d5d238')} onChange={e => zetJaar(e.target.value)} /></label>
      <label className="col-md-4">{vertaalTaal('auto.sorteren_f57af0a9')}<select className="form-select" value={sorteer} onChange={e => zetSorteer(e.target.value)}><option value="datum">{vertaalTaal('auto.datum_56f3988c')}</option><option value="titel">{vertaalTaal('auto.titel_09ea0d77')}</option><option value="grootte">{vertaalTaal('auto.omvang_644ea63b')}</option><option value="afzender">{vertaalTaal('auto.afzender_036144da')}</option><option value="score">{vertaalTaal('auto.cijfer_0cef6ea6')}</option></select></label>
      <label className="col-md-4">{vertaalTaal('auto.minimumcijfer_dad197d8')}<input className="form-control" type="number" min="0" max="10" step="0.1" value={minimumCijfer} onChange={e => zetMinimumCijfer(e.target.value)} /></label>
      <label className="col-md-4 form-check align-self-end"><input className="form-check-input" type="checkbox" checked={oplopend} onChange={e => zetOplopend(e.target.checked)} /> {vertaalTaal('auto.oplopend_sorteren_209b131e')}</label>
    </div>
    <div><button className="btn btn-primary" type="button" disabled={!naam.trim() || bron.profielen.length >= 30 || opslaan.isPending} onClick={nieuwProfiel}>{vertaalTaal('auto.profiel_bewaren_6baa4696')}</button></div>
  </section>
}
