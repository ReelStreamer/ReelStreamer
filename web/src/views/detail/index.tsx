// Detailpagina in de opzet van de profielpagina van de template.
// De werking (afspelen, NZB, SABnzbd, blokkeren) komt uit het oude scherm.
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Spinner } from 'react-bootstrap'
import { api } from '@/api/client'
import DetailInhoud from './DetailInhoud'

const DetailPagina = () => {
  const { id = '' } = useParams()
  const spot = useQuery({ queryKey: ['spot', id], queryFn: () => api.spot(id), retry: false })
  if (spot.isPending) return <div className="content-wrapper text-center py-5"><Spinner animation="border" variant="primary" role="status" /></div>
  if (spot.isError)
    return (
      <div className="content-wrapper">
        <Alert variant="danger">{spot.error.message || 'De spot kon niet worden geladen.'}</Alert>
        <Button onClick={() => history.back()}>Terug</Button>
      </div>
    )
  return <DetailInhoud key={id} id={id} f={spot.data} />
}

export default DetailPagina
