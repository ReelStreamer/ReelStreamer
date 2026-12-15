// De ruwe NFO van de spot; wordt pas opgehaald als het tabblad open staat.
import { vertaalTaal } from '@/taal'
import { useQuery } from '@tanstack/react-query'
import { Alert } from 'react-bootstrap'
import { ApiFout } from '@/api/client'

export default function NfoTab({ id }: { id: string }) {
  const nfo = useQuery({
    queryKey: ['spot-nfo', id],
    queryFn: async () => {
      const antwoord = await fetch(`/api/spots/${encodeURIComponent(id)}/nfo`, { headers: { Accept: 'text/plain' } })
      if (!antwoord.ok) {
        let melding = `Ruwe NFO ophalen mislukt (${antwoord.status}).`
        try { melding = (await antwoord.json()).melding ?? melding } catch {}
        throw new ApiFout(antwoord.status, melding)
      }
      return antwoord.text()
    },
    retry: false,
  })

  return (
    <section aria-labelledby="ruwe-nfo-titel">
      <h2 id="ruwe-nfo-titel" className="visually-hidden">{vertaalTaal('auto.ruwe_nfo_229aff21')}</h2>
      {nfo.isLoading && <p role="status">{vertaalTaal('auto.ruwe_nfo_ophalen_a97f9f00')}</p>}
      {nfo.isError && <Alert variant="danger">{nfo.error.message || 'Ruwe NFO kon niet worden geladen.'}</Alert>}
      {nfo.data !== undefined && <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{nfo.data}</pre>}
    </section>
  )
}
