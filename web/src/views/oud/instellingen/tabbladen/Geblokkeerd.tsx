import Tip from '../Tip'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, ApiFout } from '../../../../api/client'
import { type Blacklist } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'
import { Teken } from './gedeeld'

export function GeblokkeerdPaneel({ blokkades }: { blokkades: import('../../../../api/typen').Blokkade[] }) {
  const cache = useQueryClient()
  const deblokkeren = useMutation({
    mutationFn: api.spotterDeblokkeer,
    onSuccess: () => cache.invalidateQueries({ queryKey: ['instellingen', 'geblokkeerd'] }),
  })
  return <div className={styles.kolommen}>
    <CentraleBlacklist />
    {blokkades.length === 0 ? <p>Je hebt niemand geblokkeerd.</p> : <div className={styles.blokkades}>
      <h3>Geblokkeerde spotters</h3>
      {deblokkeren.isError && <p role="alert">{deblokkeren.error.message || 'Blokkade opheffen mislukt.'}</p>}
      <table className="table table-striped table-hover align-middle">
        <thead><tr><th>Afzender</th><th>Spotter-id</th><th>Reden</th><th>Sinds</th><th>Actie</th></tr></thead>
        <tbody>{blokkades.map(b => <tr key={b.spotterId}>
          <td>{b.poster || 'Onbekend'}</td><td>{b.spotterId}</td><td>{b.reden || '—'}</td><td>{new Date(b.sinds).toLocaleDateString('nl-NL')}</td>
          <td><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => deblokkeren.mutate(b.spotterId)} disabled={deblokkeren.isPending}>Opheffen</button></td>
        </tr>)}</tbody>
      </table>
    </div>}
  </div>
}

function CentraleBlacklist() {
  const query = useQuery({ queryKey: ['instellingen', 'blacklist'], queryFn: api.blacklist, retry: false, refetchOnWindowFocus: false })
  return <Paneel titel="Centrale blacklist"><section aria-labelledby="centrale-blacklist-kop">
    <h3 id="centrale-blacklist-kop" className="visually-hidden">Centrale blacklist</h3>
    {query.isPending && <p role="status">Blacklistinstellingen laden…</p>}
    {query.isError && <div role="alert"><p>{query.error.message || 'De blacklistinstellingen konden niet worden geladen.'}</p><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => void query.refetch()}>Opnieuw proberen</button></div>}
    {query.data && <CentraleBlacklistForm bron={query.data} />}
  </section></Paneel>
}

function CentraleBlacklistForm({ bron }: { bron: Blacklist }) {
  const cache = useQueryClient()
  const [url, zetUrl] = useState(bron.url)
  const [melding, zetMelding] = useState('')
  const [veldFout, zetVeldFout] = useState('')
  const opslaan = useMutation({
    mutationFn: () => api.blacklistOpslaan(url.trim()),
    onSuccess: data => { cache.setQueryData(['instellingen', 'blacklist'], data); zetUrl(data.url); zetVeldFout(''); zetMelding('Adres opgeslagen.') },
    onError: error => { zetMelding(error.message || 'Het adres kon niet worden opgeslagen.'); zetVeldFout(error instanceof ApiFout ? error.fouten?.url ?? '' : '') },
  })
  const bijwerken = useMutation({
    mutationFn: api.blacklistBijwerken,
    onSuccess: data => { cache.setQueryData(['instellingen', 'blacklist'], data); zetUrl(data.url); zetVeldFout(''); zetMelding('Blacklist bijgewerkt.') },
    onError: error => { zetMelding(error.message || 'De blacklist kon niet worden bijgewerkt.') },
  })
  return <>
    <form onSubmit={event => { event.preventDefault(); zetMelding(''); opslaan.mutate() }}>
      <label className="form-label" htmlFor="centrale-blacklist-url">Adres van de centrale blacklist<Tip bij="centrale-blacklist-url" /></label>
      <div className="d-flex flex-wrap align-items-start gap-2">
        <div className="input-group flex-grow-1" style={{ minWidth: '12rem' }}><span className="input-group-text"><Teken naam="link" /></span><input className="form-control" id="centrale-blacklist-url" type="text" inputMode="url" value={url} onChange={event => { zetUrl(event.target.value); zetVeldFout(''); zetMelding(''); opslaan.reset() }} aria-invalid={Boolean(veldFout)} aria-describedby={veldFout ? 'centrale-blacklist-fout' : undefined} placeholder="https://…" /></div>
        <button className="btn btn-primary text-nowrap" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
        <button className="btn btn-sm btn-outline-primary text-nowrap" type="button" onClick={() => { zetMelding(''); bijwerken.mutate() }} disabled={!bron.url || bijwerken.isPending}>{bijwerken.isPending ? 'Bijwerken…' : 'Nu bijwerken'}</button>
      </div>
      {veldFout && <p id="centrale-blacklist-fout" role="alert">{veldFout}</p>}
    </form>
    <p>{bron.aantal} afzenders{bron.bijgewerkt ? `, bijgewerkt op ${new Date(bron.bijgewerkt).toLocaleString('nl-NL')}` : ', nog niet bijgewerkt'}.</p>
    {melding && <p role={opslaan.isError || bijwerken.isError ? 'alert' : 'status'}>{melding}</p>}
  </>
}
