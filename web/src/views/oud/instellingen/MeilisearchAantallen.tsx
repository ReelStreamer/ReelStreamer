import { vertaalTaal } from '@/taal'
import { useQuery } from '@tanstack/react-query'
import { haal } from '@/api/client'

type Aantallen = { spots: number; geindexeerd: number | null; inOpbouw: number | null }
const getal = (n: number) => n.toLocaleString('nl-NL')

export default function MeilisearchAantallen() {
  const q = useQuery({ queryKey: ['meilisearch-aantallen'], queryFn: () => haal<Aantallen>('/api/instellingen/meilisearch/aantallen'), refetchInterval: 5000, retry: false })
  if (typeof q.data?.spots !== 'number') return null
  const { spots, geindexeerd, inOpbouw } = q.data
  if (geindexeerd === null) return <p role="status">{getal(spots)} {vertaalTaal('auto.spots_het_aantal_in_de_zoekindex_is_niet_op_te_vrage_8a9d9b55')}</p>
  return (
    <p role="status" className="fw-500">
      {getal(geindexeerd)} {vertaalTaal('auto.van_9625faa2')} {getal(spots)} {vertaalTaal('auto.spots_geindexeerd_ab1d62e8')}
      {inOpbouw !== null && ` · herindexering bezig: ${getal(inOpbouw)} van ${getal(spots)}`}
    </p>
  )
}
