import type { MouseEvent } from 'react'
import { useBewaardeSpots, useBewaarSpot } from './bewaardeSpots'

export function BewaardeSter({ messageId, className }: { messageId: string; className?: string }) {
  const lijst = useBewaardeSpots()
  const bewaren = lijst.data?.includes(messageId) ?? false
  const wijzig = useBewaarSpot()
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    wijzig.mutate({ messageId, bewaren: !bewaren })
  }
  return <>
    <button type="button" className={className} aria-label={bewaren ? 'Van watchlist verwijderen' : 'Aan watchlist toevoegen'} aria-pressed={bewaren} title={bewaren ? 'Verwijderen uit bewaard' : 'Spot bewaren'} disabled={lijst.isPending || lijst.isError || wijzig.isPending} onClick={click} onKeyDown={event => event.stopPropagation()}>{bewaren ? '★' : '☆'}</button>
    {lijst.isError && <span role="alert">Watchlist kon niet worden geladen.</span>}
    {wijzig.isError && <span role="alert">{wijzig.error instanceof Error ? wijzig.error.message : 'Bewaarde spots opslaan is mislukt.'}</span>}
  </>
}
