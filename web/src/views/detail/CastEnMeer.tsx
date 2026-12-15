// Regisseur, cast en "meer zoals dit" (alleen titels waarvan je ook zelf een spot hebt).
import { vertaalTaal } from '@/taal'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from 'react-bootstrap'
import ComponentCard from '@/components/ComponentCard'
import { Link } from 'react-router'

type Persoon = { naam: string; rol: string | null; foto: string | null; id: number | null }
type Eigen = { messageId: string; titel: string; jaar: number | null; poster: string | null; waardering: number | null }
type Extra = { regie: Persoon[]; cast: Persoon[]; verwant: Eigen[] }

async function haalExtra(id: string, deel: 'cast' | 'meer'): Promise<Extra> {
  const antwoord = await fetch(`/api/spots/${encodeURIComponent(id)}/extra?deel=${deel}`)
  if (!antwoord.ok) {
    const fout = (await antwoord.json().catch(() => null)) as { melding?: string } | null
    throw new Error(fout?.melding ?? 'Cast kon niet worden opgehaald.')
  }
  return (await antwoord.json()) as Extra
}

const Persoonkaart = ({ persoon, children }: { persoon: Persoon; children: ReactNode }) =>
  persoon.id
    ? <Link className="detail-persoon" to={`/persoon/${persoon.id}`}>{children}</Link>
    : <span className="detail-persoon">{children}</span>

const CastEnMeer = ({ id, deel }: { id: string; deel: 'cast' | 'meer' }) => {
  const extra = useQuery({ queryKey: ['spot-extra', id, deel], queryFn: () => haalExtra(id, deel), retry: false })
  if (deel === 'meer' && !extra.data) return null
  if (extra.isPending) return <p className="text-muted" role="status">{vertaalTaal('auto.cast_ophalen_a2f12d45')}</p>
  if (extra.isError)
    return (
      <p className="text-muted">
        {vertaalTaal('auto.geen_cast_0f699fb9')} {extra.error.message} <Link to="/instellingen?tab=posters">{vertaalTaal('auto.naar_posters_05e0e711')}</Link>
      </p>
    )
  const personen = [...extra.data.regie, ...extra.data.cast]
  return (
    <>
      {deel === 'cast' && personen.length > 0 && (
        <ComponentCard title={<h2>{vertaalTaal('auto.cast_en_regie_e0a6079d')}</h2>} toolbox zonderSluiten onthoud="nzbs_paneel_cast">
        <div className="panel-content detail-rij">
          {personen.map((p, i) => (
            <Persoonkaart key={`${p.naam}-${i}`} persoon={p}>
              {p.foto ? <img src={p.foto} alt="" loading="lazy" /> : <span className="detail-letter" aria-hidden="true">{p.naam.charAt(0)}</span>}
              <strong>{p.naam}</strong>
              {p.rol && <small className="text-muted">{p.rol}</small>}
            </Persoonkaart>
          ))}
        </div>
        </ComponentCard>
      )}
      {deel === 'meer' && extra.data.verwant.length > 0 && (
        <ComponentCard title={<h2>{vertaalTaal('auto.meer_zoals_dit_f69db9fa')} <span className="fw-light"><i>{vertaalTaal('auto.staan_ook_in_je_spots_5c21cd3c')}</i></span></h2>} toolbox zonderSluiten onthoud="nzbs_paneel_meer">
          <div className="panel-content detail-rij">
            {extra.data.verwant.map((v) => (
              <Link key={v.messageId} to={`/detail/${encodeURIComponent(v.messageId)}`} className="detail-verwant" title={v.titel}>
                <Card className="shadow-sm">
                  {v.poster ? <img src={v.poster} alt="" loading="lazy" /> : <span className="detail-letter">{v.titel.charAt(0)}</span>}
                </Card>
                <span>{v.titel}</span>
                <small className="text-muted">{[v.jaar, v.waardering && `★ ${v.waardering.toLocaleString('nl-NL')}`].filter(Boolean).join(' · ')}</small>
              </Link>
            ))}
          </div>
        </ComponentCard>
      )}
    </>
  )
}

export default CastEnMeer
