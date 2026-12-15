// Server status voor een gewone gebruiker: alleen of de server draait en welke versie.
import { vertaalTaal } from '@/taal'
import { useQuery } from '@tanstack/react-query'
import { Alert, Badge } from 'react-bootstrap'
import ComponentCard from '@/components/ComponentCard'
import { api } from '@/api/client'

export default function EenvoudigeStatus() {
  const server = useQuery({ queryKey: ['gezondheid'], queryFn: api.gezondheid, retry: false, refetchInterval: 30_000 })
  return <ComponentCard title={<h2>{vertaalTaal('auto.server_status_df6cf078')}</h2>} toolbox zonderSluiten>
    <div className="panel-content">
      {server.isPending && <p role="status" className="mb-0">{vertaalTaal('auto.status_laden_2b5e2389')}</p>}
      {server.isError && <Alert variant="danger" className="mb-0">{vertaalTaal('auto.de_server_is_niet_bereikbaar_1947f9e1')}</Alert>}
      {server.data && !server.isError && <><p><Badge bg="success">{vertaalTaal('auto.server_draait_ced32fdf')}</Badge></p><p className="mb-0">{vertaalTaal('auto.versie_d2c6c3e1')} {server.data.versie}</p></>}
    </div>
  </ComponentCard>
}
