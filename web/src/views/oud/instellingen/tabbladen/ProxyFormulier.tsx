// Vertrouwde proxies: de herkende proxy met één klik toevoegen, of zelf een adres of reeks intypen.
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
          Staat er een proxy vóór de server (bijvoorbeeld voor HTTPS), voeg zijn adres dan toe. De server ziet dan het
          adres van de bezoeker en dat de verbinding beveiligd is. Een proxy op dezelfde computer werkt vanzelf.
        </p>
        <p>Je verbindt nu vanaf <strong>{bron.jouwAdres ?? 'een onbekend adres'}</strong>.</p>
        <label className="form-check form-switch mb-3">
          <input role="switch" type="checkbox" className="form-check-input" checked={bron.eigenNetwerk} disabled={opslaan.isPending}
            onChange={(e) => opslaan.mutate({ adressen: bron.eigen, eigenNetwerk: e.target.checked })} />
          {' '}Alle adressen op het eigen netwerk vertrouwen (bijvoorbeeld je router)
        </label>
        {bron.herkend.map((adres) => (
          <div key={adres} className="alert alert-warning d-flex flex-wrap align-items-center gap-2">
            <span className="me-auto">Via <strong>{adres}</strong> komt doorgestuurd verkeer binnen. Vertrouw dit alleen als het jouw proxy is.</span>
            <button type="button" className="btn btn-warning btn-sm" disabled={opslaan.isPending} onClick={() => voegToe(adres)}>Vertrouwen</button>
          </div>
        ))}
        <ul className="list-group">
          {bron.eigen.map((adres) => (
            <li key={adres} className="list-group-item d-flex align-items-center gap-2">
              <span className="me-auto">{adres}</span>
              <button type="button" className="btn btn-outline-danger btn-sm" disabled={opslaan.isPending} aria-label={`${adres} verwijderen`}
                onClick={() => opslaan.mutate({ adressen: bron.eigen.filter((a) => a !== adres) })}>Verwijderen</button>
            </li>
          ))}
          {bron.vast.map((adres) => <li key={`vast-${adres}`} className="list-group-item">{adres} <span className="text-muted">(vast ingesteld bij het starten)</span></li>)}
          {!bron.eigen.length && !bron.vast.length && <li className="list-group-item text-muted">Nog geen proxies toegevoegd.</li>}
        </ul>
        <form onSubmit={verzend}>
          <label className="form-label" htmlFor="proxy-adres">Adres of reeks</label>
          <div className="input-group">
            <input className="form-control" id="proxy-adres" placeholder="192.168.1.1 of 10.0.0.0/8" value={nieuw} onChange={(e) => zetNieuw(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={opslaan.isPending || !nieuw.trim()}>Toevoegen</button>
          </div>
        </form>
        {fout && <p role="alert">{fout}</p>}
      </div>
    </Paneel>
  )
}
