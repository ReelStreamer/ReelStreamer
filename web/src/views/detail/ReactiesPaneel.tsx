// Reacties op de spot, met blokkeren per schrijver.
import { vertaalTaal } from '@/taal'
import { Button } from 'react-bootstrap'
import Paneel from '@/ui/Paneel'
import { datum, type Blokkade } from './gedeeld'
import type { SpotGegevens } from './useSpotGegevens'

type Props = { reacties: SpotGegevens['reacties']; blokkeer: (doel: Blokkade) => void }

export default function ReactiesPaneel({ reacties, blokkeer }: Props) {
  return (
    <Paneel titel="Reacties" bijschrift={reacties.data?.length ?? '…'} onthoud="nzbs_paneel_reacties">
      {reacties.isError && <p role="alert">{vertaalTaal('auto.reacties_konden_niet_worden_geladen_38a84537')}</p>}
      {reacties.data?.length === 0 && <p className="mb-0">{vertaalTaal('auto.nog_geen_reacties_ddf0fd2a')}</p>}
      <ul className="list-group list-group-flush">
        {reacties.data?.map((r) => (
          <li key={r.messageId} className="list-group-item">
            <div className="d-flex gap-2 align-items-center">
              <strong>{r.poster}</strong><small className="text-muted">{datum(r.datum)}</small>
              {r.spotterId && <Button variant="link" size="sm" className="ms-auto text-danger" onClick={() => blokkeer({ spotterId: r.spotterId!, poster: r.poster, soort: 'reactie' })}>{vertaalTaal('auto.blokkeer_1716266e')}</Button>}
            </div>
            <p className="detail-tekst mb-0">{r.tekst || 'Reactietekst nog niet beschikbaar.'}</p>
          </li>
        ))}
      </ul>
    </Paneel>
  )
}
