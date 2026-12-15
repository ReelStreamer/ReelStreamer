// Personenpagina: foto, biografie en de films en series waar iemand in speelt.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Card } from 'react-bootstrap'
import { haal } from '@/api/client'
import PageMeta from '@/components/PageMeta'

type Werk = { titel: string; jaar: number | null; poster: string | null; waardering: number | null; messageId: string | null }
export type Persoon = {
  naam: string; foto: string | null; biografie: string | null; geboren: string | null
  overleden: string | null; geboorteplaats: string | null; bekendVan: Werk[]
}

const KORT = 400
const datum = (d: string) => new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })

const Titel = ({ werk }: { werk: Werk }) => {
  const inhoud = (
    <>
      <Card className="shadow-sm">
        {werk.poster ? <img src={werk.poster} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="detail-letter">{werk.titel.charAt(0)}</span>}
      </Card>
      <span>{werk.titel}</span>
      <small className="text-muted">{[werk.jaar, werk.waardering && `★ ${werk.waardering.toLocaleString('nl-NL')}`].filter(Boolean).join(' · ')}</small>
    </>
  )
  return werk.messageId ? (
    <Link to={`/detail/${encodeURIComponent(werk.messageId)}`} className="detail-verwant" title={werk.titel}>{inhoud}</Link>
  ) : (
    <div className="detail-verwant opacity-50" style={{ filter: 'grayscale(1)' }} title={vertaalTaal('auto.titel_geen_spot_b7dbc4c4', { titel: werk.titel })}>{inhoud}</div>
  )
}

const PersoonPagina = () => {
  const { id } = useParams()
  const [alles, setAlles] = useState(false)
  const q = useQuery({ queryKey: ['persoon', id], queryFn: () => haal<Persoon>(`/api/personen/${id}`), retry: false })

  if (q.isPending) return <div className="content-wrapper"><p role="status">{vertaalTaal('auto.gegevens_ophalen_efdd1376')}</p></div>
  if (q.isError) return <div className="content-wrapper"><Alert variant="warning">{q.error.message}</Alert></div>
  const p = q.data
  const bio = p.biografie ?? ''
  const feiten = [p.geboren && `Geboren ${datum(p.geboren)}`, p.geboorteplaats, p.overleden && `Overleden ${datum(p.overleden)}`].filter(Boolean).join(' · ')

  return (
    <div className="content-wrapper">
      <PageMeta title={p.naam} />
      <Card className="mb-3">
        <Card.Body className="d-flex flex-wrap gap-4">
          {p.foto && <img src={p.foto} alt="" width={180} referrerPolicy="no-referrer" className="rounded align-self-start" />}
          <div className="flex-grow-1" style={{ flexBasis: '20rem' }}>
            <h1 className="h2 mb-1">{p.naam}</h1>
            <div className="text-muted mb-2">{feiten}</div>
            <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{alles || bio.length <= KORT ? bio : vertaalTaal('auto.waarde1_a4aa0a12', { waarde1: bio.slice(0, KORT).trimEnd() })}</p>
            {bio.length > KORT && <Button variant="link" className="p-0" onClick={() => setAlles(!alles)}>{alles ? vertaalTaal('auto.minder_51413822') : vertaalTaal('auto.lees_meer_7598c453')}</Button>}
          </div>
        </Card.Body>
      </Card>
      {p.bekendVan.length > 0 && (
        <>
          <h2 className="h5">{vertaalTaal('auto.bekend_van_18cd264b')}</h2>
          <div className="d-flex flex-wrap gap-3">
            {p.bekendVan.map((w, i) => <Titel key={`${w.titel}-${i}`} werk={w} />)}
          </div>
        </>
      )}
    </div>
  )
}

export default PersoonPagina
