// Vertrouwde proxies: de herkende proxy met één klik toevoegen, of zelf een adres of reeks intypen.
import { vertaalTaal } from '@/taal'
import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiFout } from '@/api/client'
import { proxiesApi, type ProxyOverzicht } from '@/api/proxies'
import Paneel from '@/ui/Paneel'
import styles from '../Instellingen.module.css'

export function ProxyFormulier({ bron }: { bron: ProxyOverzicht }) {
  const cache = useQueryClient()
  const [nieuw, zetNieuw] = useState('')
  const opslaan = useMutation({
    mutationFn: proxiesApi.opslaan,
    onSuccess: async () => { zetNieuw(''); await cache.invalidateQueries({ queryKey: ['instellingen', 'proxies'] }) },
  })
  const fout = opslaan.error instanceof ApiFout ? opslaan.error.fouten?.adressen ?? opslaan.error.message : opslaan.error?.message
  const voegToe = (adres: string) => opslaan.mutate({ adressen: [...bron.eigen, adres] })
  const verzend = (e: FormEvent) => {
    e.preventDefault()
    if (nieuw.trim()) voegToe(nieuw.trim())
  }
  return (
    <Paneel titel="Vertrouwde proxies">
      <div className={styles.formulier}>
        <p>
          {vertaalTaal('auto.staat_er_een_proxy_voor_de_server_bijvoorbeeld_voor__67a598e8')}
        </p>
        <p>{vertaalTaal('auto.je_verbindt_nu_vanaf_c4889421')} <strong>{bron.jouwAdres ?? 'een onbekend adres'}</strong>.</p>
        <label className="form-check form-switch mb-3">
          <input role="switch" type="checkbox" className="form-check-input" checked={bron.eigenNetwerk} disabled={opslaan.isPending}
            onChange={(e) => opslaan.mutate({ adressen: bron.eigen, eigenNetwerk: e.target.checked })} />
          {' '}{vertaalTaal('auto.alle_adressen_op_het_eigen_netwerk_vertrouwen_bijvoo_6c21cdd1')}
        </label>
        {bron.herkend.map((adres) => (
          <div key={adres} className="alert alert-warning d-flex flex-wrap align-items-center gap-2">
            <span className="me-auto">{vertaalTaal('auto.via_cb9e56b3')} <strong>{adres}</strong> {vertaalTaal('auto.komt_doorgestuurd_verkeer_binnen_vertrouw_dit_alleen_9ddc1b2f')}</span>
            <button type="button" className="btn btn-warning btn-sm" disabled={opslaan.isPending} onClick={() => voegToe(adres)}>{vertaalTaal('auto.vertrouwen_e38beba2')}</button>
          </div>
        ))}
        <ul className="list-group">
          {bron.eigen.map((adres) => (
            <li key={adres} className="list-group-item d-flex align-items-center gap-2">
              <span className="me-auto">{adres}</span>
              <button type="button" className="btn btn-outline-danger btn-sm" disabled={opslaan.isPending} aria-label={vertaalTaal('auto.adres_verwijderen_ed757541', { adres: adres })}
                onClick={() => opslaan.mutate({ adressen: bron.eigen.filter((a) => a !== adres) })}>{vertaalTaal('auto.verwijderen_f69c8424')}</button>
            </li>
          ))}
          {bron.vast.map((adres) => <li key={`vast-${adres}`} className="list-group-item">{adres} <span className="text-muted">{vertaalTaal('auto.vast_ingesteld_bij_het_starten_000d48dc')}</span></li>)}
          {!bron.eigen.length && !bron.vast.length && <li className="list-group-item text-muted">{vertaalTaal('auto.nog_geen_proxies_toegevoegd_928d80c3')}</li>}
        </ul>
        <form onSubmit={verzend}>
          <label className="form-label" htmlFor="proxy-adres">{vertaalTaal('auto.adres_of_reeks_0d54bf59')}</label>
          <div className="input-group">
            <input className="form-control" id="proxy-adres" placeholder={vertaalTaal('auto.192_168_1_1_of_10_0_0_0_8_5e222ae7')} value={nieuw} onChange={(e) => zetNieuw(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={opslaan.isPending || !nieuw.trim()}>{vertaalTaal('auto.toevoegen_3ac669cb')}</button>
          </div>
        </form>
        {fout && <p role="alert">{fout}</p>}
      </div>
    </Paneel>
  )
}
