// Server status voor een gewone gebruiker: alleen of de server draait en welke versie.
import { useQuery } from '@tanstack/react-query'
import { Alert, Badge } from 'react-bootstrap'
import ComponentCard from '@/components/ComponentCard'
import { api } from '@/api/client'

export default function EenvoudigeStatus() {
  const server = useQuery({ queryKey: ['gezondheid'], queryFn: api.gezondheid, retry: false, refetchInterval: 30_000 })
  return <ComponentCard title={<h2>Server status</h2>} toolbox zonderSluiten>
    <div className="panel-content">
      {server.isPending && <p role="status" className="mb-0">Status laden…</p>}
      {server.isError && <Alert variant="danger" className="mb-0">De server is niet bereikbaar.</Alert>}
      {server.data && !server.isError && <><p><Badge bg="success">Server draait</Badge></p><p className="mb-0">Versie {server.data.versie}</p></>}
    </div>
  </ComponentCard>
}
