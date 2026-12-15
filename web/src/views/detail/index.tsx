// Detailpagina in de opzet van de profielpagina van de template.
// De werking (afspelen, NZB, SABnzbd, blokkeren) komt uit het oude scherm.
import { vertaalTaal } from '@/taal'
import { useRef, type CSSProperties } from 'react'
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Modal, Spinner } from 'react-bootstrap'
import { api } from '@/api/client'
import DetailInhoud from './DetailInhoud'
import styles from './DetailModal.module.css'

const DetailPagina = ({ sluitModal, doorzichtigheid = 60 }: { sluitModal?: () => void; doorzichtigheid?: number }) => {
  const modalContainer = useRef<HTMLDivElement>(null)
  const { id = '' } = useParams()
  const spot = useQuery({ queryKey: ['spot', id], queryFn: () => api.spot(id), retry: false })
  const inhoud = spot.isPending
    ? <div className="content-wrapper text-center py-5"><Spinner animation="border" variant="primary" role="status" /></div>
    : spot.isError
      ? <div className="content-wrapper">
          <Alert variant="danger">{spot.error.message || 'De spot kon niet worden geladen.'}</Alert>
          <Button onClick={sluitModal ?? (() => history.back())}>{vertaalTaal('auto.terug_904ac238')}</Button>
        </div>
      : <DetailInhoud key={id} id={id} f={spot.data} sluitModal={sluitModal} />

  if (!sluitModal) return inhoud

  return (
    <div ref={modalContainer} style={{ '--detail-achtergrond-dekking': 1 - doorzichtigheid / 100 } as CSSProperties}>
      <Modal show onHide={sluitModal} container={() => modalContainer.current} backdropClassName={styles.achtergrond}
        centered size="xl" scrollable aria-label={vertaalTaal('auto.spotdetails_414ad0cd')}>
        {!spot.isSuccess && <Modal.Header closeButton closeLabel="Sluiten" />}
        <Modal.Body>{inhoud}</Modal.Body>
      </Modal>
    </div>
  )
}

export default DetailPagina
