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

  if (query.isPending) return <p role="status">Zoekprofielen laden…</p>
  if (query.isError) return <p role="alert">{query.error.message}</p>
  return <section aria-label="Persoonlijke zoekprofielen" className="d-grid gap-3">
    <p>Bewaar zoekfilters voor jezelf. Een profiel wordt toegepast op de spotlijst; je kunt er maximaal 30 bewaren.</p>
    {fout && <p role="alert">{fout}</p>}
    <div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>Profiel</th><th>Filters</th><th>Acties</th></tr></thead><tbody>
      {bron.profielen.map(p => <tr key={p.id}><td>{p.naam}{p.id === bron.actiefId && <span className="badge text-bg-primary ms-2">Actief</span>}</td><td>{[p.categorie == null ? null : PROFIEL_CATEGORIEEN[p.categorie]?.naam, ...(p.sub ?? '').split(',').filter(Boolean).map(c => subNaam(PROFIEL_CATEGORIEEN[p.categorie ?? -1]?.slug, c)), p.veld, p.jaar, p.sorteer, p.minimumCijfer == null ? null : `cijfer ≥ ${p.minimumCijfer}`].filter(Boolean).join(' · ') || 'Geen extra filter'}</td><td className="d-flex gap-2"><button className="btn btn-sm btn-primary" type="button" onClick={() => toepas(p)}>Toepassen</button><button className="btn btn-sm btn-outline-danger" type="button" onClick={() => bewaar(bron.profielen.filter(x => x.id !== p.id), bron.actiefId === p.id ? null : bron.actiefId)}>Verwijderen</button></td></tr>)}
      {bron.profielen.length === 0 && <tr><td colSpan={3}>Nog geen zoekprofielen.</td></tr>}
    </tbody></table></div>
    <h3 className="h5">Nieuw profiel</h3>
    <div className="row g-2">
      <label className="col-md-4">Naam<input className="form-control" value={naam} maxLength={60} onChange={e => zetNaam(e.target.value)} /></label>
      <label className="col-md-4">Categorie<select className="form-select" value={categorie} onChange={e => { zetCategorie(e.target.value); zetSub('') }}><option value="">Alle</option>{PROFIEL_CATEGORIEEN.map((c, nr) => <option key={c.slug} value={nr}>{c.naam}</option>)}</select></label>
      <div className="col-md-4"><SubKeuze slug={categorie ? PROFIEL_CATEGORIEEN[Number(categorie)].slug : undefined} waarde={sub} wijzig={zetSub} /></div>
      <label className="col-md-4">Spotter<input className="form-control" value={poster} onChange={e => zetPoster(e.target.value)} /></label>
      <label className="col-md-4">Zoeken in<select className="form-select" value={veld} onChange={e => zetVeld(e.target.value)}><option value="">Alles</option><option value="titel">Titel</option><option value="spotter">Spotter</option></select></label>
      <label className="col-md-4">Jaar of bereik<input className="form-control" value={jaar} placeholder="2010 of 2005-2010" onChange={e => zetJaar(e.target.value)} /></label>
      <label className="col-md-4">Sorteren<select className="form-select" value={sorteer} onChange={e => zetSorteer(e.target.value)}><option value="datum">Datum</option><option value="titel">Titel</option><option value="grootte">Omvang</option><option value="afzender">Afzender</option><option value="score">Cijfer</option></select></label>
      <label className="col-md-4">Minimumcijfer<input className="form-control" type="number" min="0" max="10" step="0.1" value={minimumCijfer} onChange={e => zetMinimumCijfer(e.target.value)} /></label>
      <label className="col-md-4 form-check align-self-end"><input className="form-check-input" type="checkbox" checked={oplopend} onChange={e => zetOplopend(e.target.checked)} /> Oplopend sorteren</label>
    </div>
    <div><button className="btn btn-primary" type="button" disabled={!naam.trim() || bron.profielen.length >= 30 || opslaan.isPending} onClick={nieuwProfiel}>Profiel bewaren</button></div>
  </section>
}
