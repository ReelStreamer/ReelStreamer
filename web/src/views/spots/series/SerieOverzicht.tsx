import { useState } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Button, Card, Spinner } from 'react-bootstrap'
import { haal } from '@/api/client'
import type { FilmInfo } from '../types'
import Afleveringen from './Afleveringen'

type Serie = { sleutel: string; titel: string; afleveringen: number; spots: number; messageId: string }
type Lijst = { totaal: number; series: Serie[] }

/** Elke serie één keer; klik om de afleveringen eronder te zien. */
export default function SerieOverzicht({ q }: { q: string }) {
  const [open, setOpen] = useState('')
  const lijst = useInfiniteQuery({
    queryKey: ['series', q], initialPageParam: 1,
    queryFn: ({ pageParam }) => haal<Lijst>(`/api/spots/series?${new URLSearchParams({ q, pagina: String(pageParam) })}`),
    getNextPageParam: (laatste, alle) => (alle.length * 48 < laatste.totaal ? alle.length + 1 : undefined),
  })
  const series = lijst.data?.pages.flatMap(p => p.series) ?? []
  const ids = series.slice(-48).map(s => s.messageId)
  const info = useQuery({
    queryKey: ['series-info', ids], enabled: ids.length > 0, placeholderData: oud => oud,
    queryFn: () => haal<{ messageId: string; info: FilmInfo | null }[]>('/api/spots/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }),
  })
  const posters = new Map(info.data?.map(r => [r.messageId, r.info?.poster]))

  if (lijst.isPending) return <Spinner animation="border" role="status" />
  if (lijst.isError) return <Card body className="text-danger">De series konden niet worden geladen.</Card>
  return <>
    <p className="text-muted">{lijst.data.pages[0].totaal.toLocaleString('nl-NL')} series</p>
    {series.map(serie => <Card key={serie.sleutel} className="mb-2">
      <button type="button" className="btn text-start d-flex align-items-center gap-3 p-2" aria-expanded={open === serie.sleutel} onClick={() => setOpen(open === serie.sleutel ? '' : serie.sleutel)}>
        {posters.get(serie.messageId) ? <img src={posters.get(serie.messageId)!} alt="" width={46} className="rounded" loading="lazy" /> : <span style={{ width: 46 }} />}
        <span className="flex-grow-1 fw-500">{serie.titel}</span>
        <span className="text-muted small">{serie.afleveringen} afleveringen · {serie.spots} spots</span>
        <span aria-hidden="true">{open === serie.sleutel ? '▲' : '▼'}</span>
      </button>
      {open === serie.sleutel && <Card.Body className="border-top"><Afleveringen sleutel={serie.sleutel} /></Card.Body>}
    </Card>)}
    {lijst.hasNextPage && <div className="text-center my-3"><Button disabled={lijst.isFetchingNextPage} onClick={() => void lijst.fetchNextPage()}>Meer laden</Button></div>}
  </>
}
