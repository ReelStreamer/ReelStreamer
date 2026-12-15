import { vertaalTaal } from '@/taal'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { basePath } from '@/helpers'

const HaalNieuweSpots = () => {
  const cache = useQueryClient()
  const synchroniseren = useMutation({
    mutationFn: api.spotsSyncStart,
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['spots'] }),
        cache.invalidateQueries({ queryKey: ['dashboard-spots'] }),
        cache.invalidateQueries({ queryKey: ['browser-meldingen-spots'] }),
      ])
    },
  })

  return (
    <button
      type="button"
      className="btn btn-system"
      aria-label={vertaalTaal('auto.verversen_nieuwe_spots_ophalen_f44b22b2')}
      title={synchroniseren.isError ? vertaalTaal('auto.synchroniseren_is_niet_gestart_011aef6d') : vertaalTaal('auto.verversen_nieuwe_spots_ophalen_f44b22b2')}
      disabled={synchroniseren.isPending}
      onClick={() => synchroniseren.mutate()}>
      <svg className={`sa-icon sa-icon-2x${synchroniseren.isPending ? "icoon-draait" : ''}`} aria-hidden="true">
        <use href={`${basePath}/icons/sprite.svg#refresh-ccw`} />
      </svg>
      <span className="visually-hidden" role="status" aria-live="polite">
        {synchroniseren.isPending ? vertaalTaal('auto.spots_verversen_66c712b0') : synchroniseren.isError ? vertaalTaal('auto.spots_synchroniseren_is_niet_gelukt_06f22068') : ''}
      </span>
    </button>
  )
}

export default HaalNieuweSpots
