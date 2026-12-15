import { vertaalTaal } from '@/taal'
import { Link } from 'react-router'

export type SeizoenDeel = { messageId: string; titel: string }
const twee = (n: number) => String(n).padStart(2, '0')

/** Eén seizoen als rij knoppen; aflevering 0 is het hele seizoen. */
export default function SeizoenRij({ seizoen, delen, huidig }: { seizoen: number; delen: Map<number, SeizoenDeel>; huidig?: string }) {
  return (
    <div className="d-flex align-items-start gap-3 mb-2">
      <strong className="text-nowrap pt-1" style={{ minWidth: '6rem' }}>{vertaalTaal('auto.seizoen_4bcfbc30')} {seizoen}</strong>
      <div className="d-flex flex-wrap gap-1">
        {[...delen].sort((x, y) => x[0] - y[0]).map(([aflevering, spot]) => (
          <Link key={aflevering} to={`/detail/${encodeURIComponent(spot.messageId)}`} title={spot.titel} className={`btn btn-sm ${spot.messageId === huidig ? "btn-primary" : "btn-outline-secondary"}`} aria-current={spot.messageId === huidig ? "page" : undefined}>
            {aflevering ? vertaalTaal('auto.e_waarde1_9d3d94f7', { waarde1: twee(aflevering) }) : vertaalTaal('auto.hele_seizoen_ed4b7a1a')}
          </Link>
        ))}
      </div>
    </div>
  )
}
