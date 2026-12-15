import { vertaalTaal } from '@/taal'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'
import styles from './Downloads.module.css'

export function Downloads() {
  const cache = useQueryClient()
  const wachtrij = useQuery({ queryKey: ['sabnzbd-wachtrij'], queryFn: api.sabnzbdWachtrij, refetchInterval: 5000, retry: false })
  const actie = useMutation({ mutationFn: api.sabnzbdWachtrijActie, onSuccess: () => cache.invalidateQueries({ queryKey: ['sabnzbd-wachtrij'] }) })
  const verwijderen = useMutation({ mutationFn: api.sabnzbdWachtrijVerwijderen, onSuccess: () => cache.invalidateQueries({ queryKey: ['sabnzbd-wachtrij'] }) })
  const gepauzeerd = /pause/i.test(wachtrij.data?.status ?? '')
  return <main className={styles.pagina}>
    <header className={styles.kop}><div><h2>{vertaalTaal('auto.sabnzbd_wachtrij_68ace820')}</h2><p>{vertaalTaal('auto.voortgang_van_wat_je_naar_sabnzbd_stuurde_a0dd3690')}</p></div>
      {wachtrij.data && <button type="button" onClick={() => actie.mutate(gepauzeerd ? "resume" : "pause")} disabled={actie.isPending}>{actie.isPending ? vertaalTaal('auto.bijwerken_c9723454') : gepauzeerd ? vertaalTaal('auto.hervatten_7a7a21c2') : vertaalTaal('auto.pauzeren_bf8751d5')}</button>}
    </header>
    {wachtrij.isPending && <p role="status">{vertaalTaal('auto.sabnzbd_wachtrij_laden_2543ae00')}</p>}
    {wachtrij.isError && <div role="alert" className={styles.melding}><p>{wachtrij.error.message}</p><a href="#/instellingen?tab=sabnzbd">{vertaalTaal('auto.sabnzbd_instellen_1d5d8c23')}</a> · <button type="button" onClick={() => void wachtrij.refetch()}>{vertaalTaal('auto.opnieuw_proberen_9cfe9e0d')}</button></div>}
    {actie.isError && <p role="alert">{actie.error.message}</p>}
    {verwijderen.isError && <p role="alert">{verwijderen.error.message}</p>}
    {wachtrij.data && <>
      <div className={styles.samenvatting} aria-label={vertaalTaal('auto.wachtrijstatus_decf8ab1')}><span>{vertaalTaal('auto.status_ca77496f')} {wachtrij.data.status || 'Onbekend'}</span><span>{vertaalTaal('auto.snelheid_715ada4b')} {wachtrij.data.snelheid || '—'}</span><span>{vertaalTaal('auto.resterend_58084f01')} {wachtrij.data.resterend || '—'}</span></div>
      {!wachtrij.data.items.length ? <p className={styles.leeg}>{vertaalTaal('auto.de_sabnzbd_wachtrij_is_leeg_7eb6d25a')}</p> : <ul className={styles.lijst}>
        {wachtrij.data.items.map(item => <li key={item.id} className={styles.item}>
          <div className={styles.itemKop}><strong>{item.naam || 'NZB-download'}</strong><span>{item.status}</span></div>
          <progress max={100} value={Math.max(0, Math.min(100, item.procent))} aria-label={vertaalTaal('auto.voortgang_naam_894a4bfb', { naam: item.naam })} />
          <div className={styles.itemVoet}><span>{item.procent.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}% · {item.grootte}</span><span>{item.resterend || '—'} {vertaalTaal('auto.resterend_8ad22001')}</span><button type="button" onClick={() => { if (window.confirm(vertaalTaal('auto.verwijder_naam_uit_de_sabnzbd_wachtrij_4b616000', { naam: item.naam }))) verwijderen.mutate(item.id) }} disabled={verwijderen.isPending}>{vertaalTaal('auto.verwijderen_f69c8424')}</button></div>
        </li>)}
      </ul>}
    </>}
  </main>
}
