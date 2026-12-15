// Groen "Fully complete" of rood "Incomplete" volgens de laatste controle; nooit gecontroleerd: niets.
import { vertaalTaal } from '@/taal'
import { useQuery } from '@tanstack/react-query'
import { Badge } from 'react-bootstrap'
import { api } from '@/api/client'
import { leesNzbVanSpot } from '@/onderdelen/nzbVanSpot'

const CompleetLabel = ({ spotId }: { spotId: string }) => {
  const nzb = useQuery({ queryKey: ['nzb-van-spot', spotId], queryFn: () => leesNzbVanSpot(spotId), staleTime: 0 })
  const uitslag = useQuery({ queryKey: ['beschikbaarheid', nzb.data], queryFn: () => api.beschikbaarheid(nzb.data!), enabled: Boolean(nzb.data), retry: false }).data
  if (!uitslag || typeof uitslag.compleet !== 'boolean') return null
  const wanneer = new Date(uitslag.wanneer).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' })
  return uitslag.compleet ? (
    <Badge bg="success" title={vertaalTaal('auto.gecontroleerd_op_wanneer_dc259ebf', { wanneer: wanneer })}>{vertaalTaal('auto.fully_complete_4fe555fa')}</Badge>
  ) : (
    <Badge bg="danger" title={vertaalTaal('auto.waarde1_aanwezig_gecontroleerd_op_wanneer_2e7b0d1d', { waarde1: uitslag.percentage.toLocaleString('nl-NL'), wanneer: wanneer })}>{vertaalTaal('auto.incomplete_68870845')}</Badge>
  )
}

export default CompleetLabel
