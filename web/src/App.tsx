import { vertaalTaal } from '@/taal'
import { Suspense, useEffect, useState } from 'react'
import { matchPath, Navigate, useLocation, useNavigate, useRoutes } from 'react-router'
import { Detail, routes } from '@/routes'
import { useWeergave } from '@/views/spots/filterState/useWeergave'
import MuziekProvider from '@/onderdelen/muziek/MuziekProvider'
import { useAanmelding } from '@/onderdelen/aanmelding'
import Splash from '@/components/Splash'
import { useQuery } from '@tanstack/react-query'
import { haal } from '@/api/client'
import InstallatieWizard from '@/views/setup/InstallatieWizard'
import type { ServerUpdateStatus } from '@/api/typen'

const ServerUpdateWaarschuwing = () => {
  const [update, zetUpdate] = useState<ServerUpdateStatus | null>(null)
  useEffect(() => {
    const stroom = new EventSource('/api/meldingen/stroom')
    const waarschuwing = (event: Event) => {
      try { zetUpdate(JSON.parse((event as MessageEvent<string>).data) as ServerUpdateStatus) } catch { /* Onverwachte eventinhoud negeren. */ }
    }
    stroom.addEventListener('server-update', waarschuwing)
    return () => stroom.close()
  }, [])
  // De melding kan opnieuw binnenkomen: verdwijnt zodra de server al op de nieuwe versie draait.
  useEffect(() => {
    if (!update?.nieuwsteVersie) return
    let weg = false
    const controleer = () => void fetch('/api/health').then(r => r.json()).then((h: { versie?: string }) => {
      if (!weg && h.versie === update.nieuwsteVersie) zetUpdate(null)
    }).catch(() => { /* De server herstart nog. */ })
    controleer()
    const timer = window.setInterval(controleer, 5000)
    return () => { weg = true; window.clearInterval(timer) }
  }, [update])
  if (!update) return null
  return <div className="alert alert-warning position-fixed top-0 start-50 translate-middle-x mt-3 shadow" role="alert" aria-live="assertive" style={{ zIndex: 1100, width: 'min(46rem, calc(100vw - 2rem))' }}>
    <div className="d-flex justify-content-between align-items-start gap-3"><span><strong>{vertaalTaal('auto.serverherstart_aangekondigd_fc9d1a69')}</strong> {vertaalTaal('auto.reelstreamer_werkt_bij_naar_versie_a6f528e8')} {update.nieuwsteVersie ?? 'de nieuwste versie'} {vertaalTaal('auto.en_start_zo_opnieuw_1512ad9e')}</span><button type="button" className="btn-close" aria-label={vertaalTaal('auto.melding_sluiten_cc923735')} onClick={() => zetUpdate(null)} /></div>
  </div>
}

const GeenServer = ({ opnieuw }: { opnieuw: () => void }) => {
  useEffect(() => {
    const timer = window.setInterval(opnieuw, 3000)
    return () => window.clearInterval(timer)
  }, [opnieuw])
  return <Splash melding="Server niet bereikbaar. ReelStreamer probeert het opnieuw…" />
}

const App = () => {
  const locatie = useLocation()
  const { pathname } = locatie
  const navigeer = useNavigate()
  const weergave = useWeergave()
  const isDetail = Boolean(matchPath('/detail/:id', pathname))
  const [achtergrond, zetAchtergrond] = useState<{ locatie: typeof locatie; index: number }>()
  const geschiedenisIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0

  useEffect(() => {
    // Niet overschrijven op /afspelen/*: die wordt vaak vanuit de detail-popup geopend (Afspelen-knop) en moet de
    // oorspronkelijke achtergrond (het overzicht erachter) niet vervangen door zichzelf.
    if (!isDetail && !pathname.startsWith('/auth/') && !pathname.startsWith('/afspelen/')) zetAchtergrond({ locatie, index: geschiedenisIndex })
  }, [locatie, isDetail, pathname, geschiedenisIndex])

  const alsModal = isDetail && weergave.detail.opening === 'modal'
  const terug = () => {
    if (achtergrond && geschiedenisIndex > achtergrond.index) void navigeer(achtergrond.index - geschiedenisIndex)
    else void navigeer('/', { replace: true })
  }
  const scherm = useRoutes(routes, alsModal ? achtergrond?.locatie ?? '/' : undefined)
  const detail = useRoutes([
    { path: '/detail/:id', element: alsModal ? <Detail sluitModal={terug} doorzichtigheid={weergave.detail.achtergrondDoorzichtigheid} /> : null },
    { path: '*', element: null },
  ])
  const status = useAanmelding()
  const installatie = useQuery({ queryKey: ['installatie-status'], queryFn: () => haal<{ nodig: boolean; accountsAan: boolean; accountsVereist?: boolean }>('/api/instellen/status'), staleTime: 30_000, retry: false })
  if (status.isPending || installatie.isPending) return <Splash />
  if (pathname.startsWith('/auth/')) return scherm
  // De eerste inrichting is bereikbaar voordat de server externe aanmeldstatus toestaat.
  if (installatie.data?.nodig && !installatie.data.accountsAan) return <InstallatieWizard accountsVereist={installatie.data.accountsVereist} beheerderNodig={installatie.data.accountsVereist} />
  // Server onbereikbaar: één rustig scherm. Niet terug naar de lader, anders bouwt de pagina zich eindeloos opnieuw op.
  if (!status.data && status.errorUpdateCount > 0) return <GeenServer opnieuw={() => void status.refetch()} />
  // Zijn er accounts en is niemand aangemeld, dan eerst aanmelden.
  if (status.data?.accountsAan && !status.data.aangemeld) return <Navigate to="/auth/login" replace />
  if (installatie.data?.nodig) return <InstallatieWizard accountsVereist={installatie.data.accountsVereist} />
  return <MuziekProvider>{scherm}<Suspense fallback={<Splash />}>{detail}</Suspense><ServerUpdateWaarschuwing /></MuziekProvider>
}

export default App
