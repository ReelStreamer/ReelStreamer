// De MDBList-sleutel voor de cijfers van IMDb en Rotten Tomatoes.
import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { MetadataInstellingen } from '@/api/typen'
import Paneel from '@/ui/Paneel'
import styles from '../Instellingen.module.css'

export function CijferSleutel({ bron, bijwerken }: { bron: MetadataInstellingen; bijwerken: (waarden: MetadataInstellingen) => void }) {
  const [sleutel, zetSleutel] = useState('')
  const opslaan = useMutation({
    mutationFn: () => api.metadataInstellingenOpslaan({ aan: bron.aan, taal: bron.taal, cijferSleutel: sleutel.trim() }),
    onSuccess: () => { bijwerken({ ...bron, cijferSleutelIngesteld: true }); zetSleutel('') },
  })
  return <Paneel titel="Cijfers (MDBList)"><form className={styles.formulier} onSubmit={(e: FormEvent) => { e.preventDefault(); opslaan.mutate() }}>
    <label className="form-label" htmlFor="mdblist-sleutel">MDBList-sleutel (voor IMDb en Rotten Tomatoes)</label>
    <input className="form-control" id="mdblist-sleutel" type="password" autoComplete="new-password" placeholder={bron.cijferSleutelIngesteld ? '******' : 'Voer je sleutel in'} value={sleutel} onChange={e => { opslaan.reset(); zetSleutel(e.target.value) }} />
    {opslaan.isError && <p role="alert">{opslaan.error.message}</p>}
    {opslaan.isSuccess && <p role="status">Opgeslagen.</p>}
    <button className="btn btn-primary" type="submit" disabled={!sleutel.trim() || opslaan.isPending}>Opslaan</button>
  </form></Paneel>
}
