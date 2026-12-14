import AppLogo from '@/components/AppLogo'
import NotificationDropdown from '@/layouts/components/topbar/components/NotificationDropdown'
import ProfileDropdown from '@/layouts/components/topbar/components/ProfileDropdown'
import ToggleMobileMenu from '@/layouts/components/topbar/components/ToggleMobileMenu'
import ToggleSidenav from '@/layouts/components/topbar/components/ToggleSidenav'
import ThemeToggler from '@/layouts/components/topbar/components/ThemeToggler.tsx'
import MaximizeScreen from '@/layouts/components/topbar/components/MaximizeScreen.tsx'
import ZoekSpots from '@/layouts/components/topbar/components/ZoekSpots'
import HaalNieuweSpots from '@/layouts/components/topbar/components/HaalNieuweSpots'
import LiveVerkeer from '@/onderdelen/LiveVerkeer'

const Topbar = () => {
  return (
    <header className="app-header">
      <div className="d-flex flex-grow-1 me-auto align-items-center topbar-links">
        <AppLogo />

        <ToggleMobileMenu />

        <ToggleSidenav />

        <ZoekSpots />
      </div>

      <div className="d-none d-lg-block"><LiveVerkeer compact /></div>
      <ThemeToggler />


      <MaximizeScreen />

      <HaalNieuweSpots />

      <NotificationDropdown />

      <ProfileDropdown />
    </header>
  )
}

export default Topbar
