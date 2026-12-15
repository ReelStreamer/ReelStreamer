import { vertaalTaal } from '@/taal'
import BackgroundAnimation from '@/components/BackgroundAnimation'
import { basePath } from '@/helpers'
import { Outlet } from 'react-router'

const AuthLayout = () => {
  return (
    <>
      <nav className="navbar navbar-expand-lg navbar-dark position-fixed w-100 py-3" style={{ zIndex: 1000 }}>
        <div className="container">
          <span className="navbar-brand">
            <span className="d-flex align-items-center gap-3 text-white">
              <svg className="sa-icon sa-icon-2x" style={{ stroke: 'currentColor' }} aria-hidden="true"><use href={`${basePath}/icons/sprite.svg#play-circle`}></use></svg>
              <span className="fw-bold fs-4">{vertaalTaal('auto.reelstreamer_62a1a6ba')}</span>
            </span>
          </span>
        </div>
      </nav>

      <section className="hero-section position-relative overflow-hidden">
        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <Outlet />
        </div>
        <BackgroundAnimation />
      </section>
    </>
  )
}

export default AuthLayout
