import { vertaalTaal } from '@/taal'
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
    {blokkades.length === 0 ? <p>{vertaalTaal('auto.je_hebt_niemand_geblokkeerd_ac4f57ee')}</p> : <div className={styles.blokkades}>
      <h3>{vertaalTaal('auto.geblokkeerde_spotters_99ac7eb3')}</h3>
      {deblokkeren.isError && <p role="alert">{deblokkeren.error.message || 'Blokkade opheffen mislukt.'}</p>}
      <table className="table table-striped table-hover align-middle">
        <thead><tr><th>{vertaalTaal('auto.afzender_036144da')}</th><th>{vertaalTaal('auto.spotter_id_2d2d0332')}</th><th>{vertaalTaal('auto.reden_60ce906f')}</th><th>{vertaalTaal('auto.sinds_4b9a3d08')}</th><th>{vertaalTaal('auto.actie_93439839')}</th></tr></thead>
        <tbody>{blokkades.map(b => <tr key={b.spotterId}>
          <td>{b.poster || 'Onbekend'}</td><td>{b.spotterId}</td><td>{b.reden || '—'}</td><td>{new Date(b.sinds).toLocaleDateString('nl-NL')}</td>
          <td><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => deblokkeren.mutate(b.spotterId)} disabled={deblokkeren.isPending}>{vertaalTaal('auto.opheffen_dc9d2076')}</button></td>
        </tr>)}</tbody>
      </table>
    </div>}
  </div>
}

function CentraleBlacklist() {
  const query = useQuery({ queryKey: ['instellingen', 'blacklist'], queryFn: api.blacklist, retry: false, refetchOnWindowFocus: false })
  return <Paneel titel="Centrale blacklist"><section aria-labelledby="centrale-blacklist-kop">
    <h3 id="centrale-blacklist-kop" className="visually-hidden">{vertaalTaal('auto.centrale_blacklist_78ad59fa')}</h3>
    {query.isPending && <p role="status">{vertaalTaal('auto.blacklistinstellingen_laden_88f3e87e')}</p>}
    {query.isError && <div role="alert"><p>{query.error.message || 'De blacklistinstellingen konden niet worden geladen.'}</p><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => void query.refetch()}>{vertaalTaal('auto.opnieuw_proberen_9cfe9e0d')}</button></div>}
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
    onSuccess: data => { cache.setQueryData(['instellingen', 'blacklist'], data); zetUrl(data.url); zetVeldFout(''); zetMelding(vertaalTaal('auto.adres_opgeslagen_b39f7251')) },
    onError: error => { zetMelding(error.message || 'Het adres kon niet worden opgeslagen.'); zetVeldFout(error instanceof ApiFout ? error.fouten?.url ?? '' : '') },
  })
  const bijwerken = useMutation({
    mutationFn: api.blacklistBijwerken,
    onSuccess: data => { cache.setQueryData(['instellingen', 'blacklist'], data); zetUrl(data.url); zetVeldFout(''); zetMelding(vertaalTaal('auto.blacklist_bijgewerkt_b2fe9390')) },
    onError: error => { zetMelding(error.message || 'De blacklist kon niet worden bijgewerkt.') },
  })
  return <>
    <form onSubmit={event => { event.preventDefault(); zetMelding(''); opslaan.mutate() }}>
      <label className="form-label" htmlFor="centrale-blacklist-url">{vertaalTaal('auto.adres_van_de_centrale_blacklist_d7b9494d')}<Tip bij="centrale-blacklist-url" /></label>
      <div className="d-flex flex-wrap align-items-start gap-2">
        <div className="input-group flex-grow-1" style={{ minWidth: '12rem' }}><span className="input-group-text"><Teken naam="link" /></span><input className="form-control" id="centrale-blacklist-url" type="text" inputMode="url" value={url} onChange={event => { zetUrl(event.target.value); zetVeldFout(''); zetMelding(''); opslaan.reset() }} aria-invalid={Boolean(veldFout)} aria-describedby={veldFout ? "centrale-blacklist-fout" : undefined} placeholder={vertaalTaal('auto.https_92f08f88')} /></div>
        <button className="btn btn-primary text-nowrap" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
        <button className="btn btn-sm btn-outline-primary text-nowrap" type="button" onClick={() => { zetMelding(''); bijwerken.mutate() }} disabled={!bron.url || bijwerken.isPending}>{bijwerken.isPending ? vertaalTaal('auto.bijwerken_c9723454') : vertaalTaal('auto.nu_bijwerken_46ff2e09')}</button>
      </div>
      {veldFout && <p id="centrale-blacklist-fout" role="alert">{veldFout}</p>}
    </form>
    <p>{bron.aantal} {vertaalTaal('auto.afzenders_527b4b6b')}{bron.bijgewerkt ? vertaalTaal('auto.bijgewerkt_op_waarde1_e6bca971', { waarde1: new Date(bron.bijgewerkt).toLocaleString('nl-NL') }) : vertaalTaal('auto.nog_niet_bijgewerkt_ce5c76b9')}.</p>
    {melding && <p role={opslaan.isError || bijwerken.isError ? "alert" : "status"}>{melding}</p>}
  </>
}
