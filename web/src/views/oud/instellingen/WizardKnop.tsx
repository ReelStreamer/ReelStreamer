import { vertaalTaal } from '@/taal'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { useAanmelding } from '@/onderdelen/aanmelding'

/** "Wizard opnieuw starten", alleen voor de beheerder. */
export default function WizardKnop() {
  const cache = useQueryClient()
  const aanmelding = useAanmelding().data
  const start = useMutation({
    mutationFn: api.installatieWizardStarten,
    onSuccess: () => {
      sessionStorage.removeItem('reelstreamer-wizard-step')
      sessionStorage.removeItem('reelstreamer-wizard-modus')
      cache.setQueryData(['installatie-status'], { nodig: true, accountsAan: aanmelding?.accountsAan ?? false })
      window.location.hash = '#/'
    },
  })
  if (aanmelding?.rol !== 'beheerder' && aanmelding?.accountsAan !== false) return null
  return (
    <div className="mt-3">
      <button className="btn btn-sm btn-outline-primary" type="button" disabled={start.isPending} onClick={() => start.mutate()}>{start.isPending ? vertaalTaal('auto.wizard_starten_875b47b1') : vertaalTaal('auto.wizard_opnieuw_starten_7f2bc708')}</button>
      {start.error && <p className="small text-danger mt-2 mb-0" role="alert">{start.error instanceof Error ? start.error.message : vertaalTaal('auto.wizard_starten_is_mislukt_849f1d82')}</p>}
    </div>
  )
}
