// De werkende schermen uit web-old, getoond binnen de SmartAdmin-indeling.
import { vertaalTaal } from '@/taal'
import { Navigate, useLocation } from 'react-router'
import { leesRoute } from '@/onderdelen/route'
import { Instellingen } from '@/views/oud/instellingen/Instellingen'
import { PERSOONLIJKE_INSTELLINGEN_TABS } from './instellingen/tabs'
import { Plugins } from '@/views/oud/plugins/Plugins'
import { StatusOverzicht } from '@/views/oud/status/ServerStatus'
import EenvoudigeStatus from '@/views/oud/status/EenvoudigeStatus'
import { useAanmelding } from '@/onderdelen/aanmelding'
import { Alert } from 'react-bootstrap'

const OudScherm = () => {
  const { pathname, search } = useLocation()
  const persoonlijk = pathname === '/persoonlijke-instellingen'
  const route = persoonlijk ? { scherm: 'instellingen' as const } : leesRoute(`#${pathname}${search}`)
  const aanmelding = useAanmelding()
  const beheerpagina = !persoonlijk && ['instellingen', 'plugins', 'status'].includes(route.scherm)
  const geenBeheerToegang = aanmelding.data?.accountsAan && aanmelding.data.rol !== 'beheerder'
  const oudeTab = new URLSearchParams(search).get('tab')
  if (!persoonlijk && route.scherm === 'instellingen' && PERSOONLIJKE_INSTELLINGEN_TABS.some(([id]) => id === oudeTab))
    return <Navigate to={`/persoonlijke-instellingen${search}`} replace />
  return (
    <div className="content-wrapper">
      {/* De oude stijlen zijn donker; dit kader houdt ze leesbaar tot ze licht zijn gemaakt. */}
      <div className={['instellingen', 'plugins', 'status'].includes(route.scherm) ? undefined : "oud-scherm"} data-bs-theme={['instellingen', 'plugins', 'status'].includes(route.scherm) ? undefined : "dark"}>
      {beheerpagina && aanmelding.isPending && <p role="status">{vertaalTaal('auto.toegang_controleren_8c77295d')}</p>}
      {beheerpagina && aanmelding.isError && <Alert variant="danger" role="alert">{vertaalTaal('auto.de_beheerdersrechten_konden_niet_worden_gecontroleer_b7a2e4f3')}</Alert>}
      {beheerpagina && geenBeheerToegang && route.scherm === 'status' && <EenvoudigeStatus />}
      {beheerpagina && geenBeheerToegang && route.scherm !== 'status' && <Alert variant="danger" role="alert">{vertaalTaal('auto.deze_pagina_is_alleen_toegankelijk_voor_beheerders_a4d364ab')}</Alert>}
      {(!beheerpagina || aanmelding.data && !geenBeheerToegang) && <>
      {/* key: een ander onderdeel uit het menu bouwt het scherm opnieuw op */}
      {route.scherm === 'instellingen' && <Instellingen key={pathname + search} persoonlijk={persoonlijk} gevraagdeTab={oudeTab} />}
      {route.scherm === 'plugins' && <Plugins id={route.id} overzicht={oudeTab === 'overzicht'} />}
      {route.scherm === 'status' && <StatusOverzicht />}
      </>}
      </div>
    </div>
  )
}

export default OudScherm
