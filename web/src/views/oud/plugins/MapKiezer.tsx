// Bladeren door de mappen op de server en er een kiezen.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, ListGroup } from 'react-bootstrap'
import { haal } from '@/api/client'

type MapLijst = { pad: string; ouder: string | null; mappen: string[]; fout: string | null }

export default function MapKiezer({ begin, kies }: { begin: string; kies: (pad: string) => void }) {
  const [pad, zetPad] = useState(begin)
  const q = useQuery({ queryKey: ['bladeren', pad], queryFn: () => haal<MapLijst>(`/api/plugin/lokalemedia/bladeren?pad=${encodeURIComponent(pad)}`), retry: false })
  const naam = (vol: string) => vol.split(/[\\/]/).filter(Boolean).pop() ?? vol
  return <div className="border rounded p-2">
    {q.isPending && <p role="status" className="mb-0">{vertaalTaal('auto.mappen_laden_2553cab4')}</p>}
    {q.isError && <Alert variant="warning" className="mb-0">{q.error.message}</Alert>}
    {q.data && <>
      <div className="d-flex align-items-center gap-2 mb-2">
        <code className="flex-grow-1 text-break">{q.data.pad || 'Deze computer'}</code>
        {q.data.pad && <Button size="sm" onClick={() => kies(q.data.pad)}>{vertaalTaal('auto.deze_map_kiezen_f6a8ba5b')}</Button>}
      </div>
      {q.data.fout && <Alert variant="warning" className="py-1">{q.data.fout}</Alert>}
      <ListGroup style={{ maxHeight: '16rem', overflowY: 'auto' }}>
        {q.data.ouder !== null && <ListGroup.Item action as="button" type="button" onClick={() => zetPad(q.data.ouder!)}>{vertaalTaal('auto.omhoog_3d812899')}</ListGroup.Item>}
        {q.data.mappen.map(m => <ListGroup.Item key={m} action as="button" type="button" onClick={() => zetPad(m)}>{naam(m)}</ListGroup.Item>)}
      </ListGroup>
    </>}
  </div>
}
