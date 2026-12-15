// Titelregel met bladeren en sluiten, en de andere versies van dezelfde titel.
import { vertaalTaal } from '@/taal'
import { useNavigate } from 'react-router'
import { Badge, Button } from 'react-bootstrap'
import type { SpotVolledig } from '@/api/typen'
import { grootte } from '@/onderdelen/opmaak'
import { Icoon, soort, spotAdres } from './gedeeld'
import type { Bladeren } from './useBladeren'
import type { SpotGegevens } from './useSpotGegevens'

type Props = { f: SpotVolledig; titel: string; gegevens: SpotGegevens; bladeren: Bladeren }

export default function Kop({ f, titel, gegevens: { info, versies }, bladeren: { vorige, volgende, naar, sluiten } }: Props) {
  const navigeer = useNavigate()
  const andere = Array.isArray(versies.data) ? versies.data : []
  return (
    <>
      {/* kop: categorie, titel — rechts bladeren en sluiten */}
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <Badge bg="primary">{soort(f)}</Badge>
        <h1 className="h4 fw-bold mb-0 me-auto min-w-0">{titel}{info?.jaar ? <span className="text-muted fw-normal"> ({info.jaar})</span> : null}</h1>
        <div className="d-flex gap-2 flex-shrink-0">
          <Button variant="outline-secondary" size="sm" disabled={!vorige} onClick={() => naar(vorige!)}><Icoon naam="chevron-left" /> {vertaalTaal('auto.vorige_3f9ac2f3')}</Button>
          <Button variant="outline-secondary" size="sm" disabled={!volgende} onClick={() => naar(volgende!)}>{vertaalTaal('auto.volgende_2c6c48c3')} <Icoon naam="chevron-right" /></Button>
          <Button variant="outline-secondary" size="sm" aria-label={vertaalTaal('auto.sluiten_dc802a5b')} onClick={sluiten}><Icoon naam="x" /></Button>
        </div>
      </div>

      {andere.length > 0 && (
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span className="text-muted">{vertaalTaal('auto.ook_beschikbaar_als_ddb03639')}</span>
          {andere.slice(0, 8).map((v) => (
            <Button key={v.messageId} variant="outline-primary" size="sm" title={v.titel} onClick={() => void navigeer(spotAdres(v.messageId))}>
              {/2160p|1080p|720p/i.exec(v.titel)?.[0] ?? 'Versie'} ({grootte(v.grootte)})
            </Button>
          ))}
        </div>
      )}
    </>
  )
}
