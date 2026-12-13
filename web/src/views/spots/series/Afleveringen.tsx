import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { haal } from '@/api/client'
import SeizoenRij from '@/views/detail/SeizoenRij'

type Spot = { messageId: string; titel: string; seizoen: number | null; aflevering: number | null }

/** Alle afleveringen van één serie, per seizoen zoals op de detailpagina (nieuwste versie per aflevering). */
export default function Afleveringen({ sleutel }: { sleutel: string }) {
  const q = useQuery({ queryKey: ['afleveringen', sleutel], queryFn: () => haal<Spot[]>(`/api/spots/series/afleveringen?${new URLSearchParams({ sleutel })}`) })
  if (q.isPending) return <p role="status">Afleveringen laden…</p>
  if (!q.data) return <p className="text-danger">De afleveringen konden niet worden geladen.</p>

  const seizoenen = new Map<number, Map<number, Spot>>()
  const overig: Spot[] = []
  for (const spot of q.data) {
    if (spot.seizoen === null) { overig.push(spot); continue }
    const delen = seizoenen.get(spot.seizoen) ?? new Map<number, Spot>()
    if (!delen.has(spot.aflevering ?? 0)) delen.set(spot.aflevering ?? 0, spot)
    seizoenen.set(spot.seizoen, delen)
  }

  return <>
    {[...seizoenen].sort((a, b) => a[0] - b[0]).map(([seizoen, delen]) => <SeizoenRij key={seizoen} seizoen={seizoen} delen={delen} />)}
    {overig.map(s => <div key={s.messageId}><Link to={`/detail/${encodeURIComponent(s.messageId)}`} className="text-break">{s.titel}</Link></div>)}
  </>
}
