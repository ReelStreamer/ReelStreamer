import { useQuery } from '@tanstack/react-query'
import { haal } from '@/api/client'

type Aantallen = { spots: number; geindexeerd: number | null; inOpbouw: number | null }
const getal = (n: number) => n.toLocaleString('nl-NL')

export default function MeilisearchAantallen() {
  const q = useQuery({ queryKey: ['meilisearch-aantallen'], queryFn: () => haal<Aantallen>('/api/instellingen/meilisearch/aantallen'), refetchInterval: 5000, retry: false })
  if (typeof q.data?.spots !== 'number') return null
  const { spots, geindexeerd, inOpbouw } = q.data
  if (geindexeerd === null) return <p role="status">{getal(spots)} spots; het aantal in de zoekindex is niet op te vragen.</p>
  return (
    <p role="status" className="fw-500">
      {getal(geindexeerd)} van {getal(spots)} spots geïndexeerd
      {inOpbouw !== null && ` · herindexering bezig: ${getal(inOpbouw)} van ${getal(spots)}`}
    </p>
  )
}
