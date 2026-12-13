// De werkende schermen uit web-old, getoond binnen de SmartAdmin-indeling.
import { Navigate, useLocation } from 'react-router'
import { leesRoute } from '@/onderdelen/route'
import { SpotDetail } from '@/views/oud/detail/SpotDetail'
import { Instellingen } from '@/views/oud/instellingen/Instellingen'
import { PERSOONLIJKE_INSTELLINGEN_TABS } from './instellingen/tabs'
import { Plugins } from '@/views/oud/plugins/Plugins'
import { Bibliotheek } from '@/views/oud/bibliotheek/Bibliotheek'
import { StatusOverzicht } from '@/views/oud/status/ServerStatus'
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
      <div className={['instellingen', 'plugins', 'status', 'bibliotheek'].includes(route.scherm) ? undefined : 'oud-scherm'} data-bs-theme={['instellingen', 'plugins', 'status', 'bibliotheek'].includes(route.scherm) ? undefined : 'dark'}>
      {beheerpagina && aanmelding.isPending && <p role="status">Toegang controleren…</p>}
      {beheerpagina && aanmelding.isError && <Alert variant="danger" role="alert">De beheerdersrechten konden niet worden gecontroleerd. Vernieuw de pagina of meld opnieuw aan.</Alert>}
      {beheerpagina && geenBeheerToegang && <Alert variant="danger" role="alert">Deze pagina is alleen toegankelijk voor beheerders.</Alert>}
      {(!beheerpagina || aanmelding.data && !geenBeheerToegang) && <>
      {route.scherm === 'detail' && <SpotDetail id={route.id} groep={route.groep} versies={route.versies} melding={route.melding} />}
      {/* key: een ander onderdeel uit het menu bouwt het scherm opnieuw op */}
      {route.scherm === 'instellingen' && <Instellingen key={pathname + search} persoonlijk={persoonlijk} gevraagdeTab={oudeTab} />}
      {route.scherm === 'plugins' && <Plugins id={route.id} />}
      {route.scherm === 'bibliotheek' && <Bibliotheek />}
      {route.scherm === 'status' && <StatusOverzicht />}
      </>}
      </div>
    </div>
  )
}

export default OudScherm
