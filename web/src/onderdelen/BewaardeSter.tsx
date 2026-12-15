import { vertaalTaal } from '@/taal'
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
    <button type="button" className={className} aria-label={bewaren ? vertaalTaal('auto.van_watchlist_verwijderen_680df8de') : vertaalTaal('auto.aan_watchlist_toevoegen_9c629ab4')} aria-pressed={bewaren} title={bewaren ? vertaalTaal('auto.verwijderen_uit_bewaard_37eebde0') : vertaalTaal('auto.spot_bewaren_d39a8bd7')} disabled={lijst.isPending || lijst.isError || wijzig.isPending} onClick={click} onKeyDown={event => event.stopPropagation()}>{bewaren ? '★' : '☆'}</button>
    {lijst.isError && <span role="alert">{vertaalTaal('auto.watchlist_kon_niet_worden_geladen_b7d45c3d')}</span>}
    {wijzig.isError && <span role="alert">{wijzig.error instanceof Error ? wijzig.error.message : vertaalTaal('auto.bewaarde_spots_opslaan_is_mislukt_ea63407a')}</span>}
  </>
}
