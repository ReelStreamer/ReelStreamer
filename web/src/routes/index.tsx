import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import MainLayout from '@/layouts/MainLayout.tsx'
import AuthLayout from '@/layouts/AuthLayout.tsx'

const Documentatie = lazy(() => import('@/views/documentatie'))
const Spots = lazy(() => import('@/views/spots'))
export const Detail = lazy(() => import('@/views/detail'))
const OudScherm = lazy(() => import('@/views/oud'))
const Nzb = lazy(() => import('@/views/nzb'))
const Downloaded = lazy(() => import('@/views/downloads'))
const Meldingen = lazy(() => import('@/views/meldingen'))
const Wensen = lazy(() => import('@/views/wensen'))
const Titel = lazy(() => import('@/views/titel'))
const Persoon = lazy(() => import('@/views/persoon'))
const Speler = lazy(() => import('@/views/speler'))
const Gebruikers = lazy(() => import('@/views/gebruikers'))
const ReelStreamer = lazy(() => import('@/views/reelstreamer'))
const LokaleMedia = lazy(() => import('@/views/lokale-media'))
const TorznabSearch = lazy(() => import('@/views/torznab-search'))

//auth pages
const Login = lazy(() => import('@/views/auth/login'))
const Register = lazy(() => import('@/views/auth/register'))
const Page404 = lazy(() => import('@/views/other-pages/404'))
const authPages: RouteObject[] = [
  {
    element: <AuthLayout />,
    children: [
      { path: '/auth/login', element: <Login /> },
      { path: '/auth/register', element: <Register /> },
    ],
  },
]

const appPages: RouteObject[] = [
  {
    element: <MainLayout />,
    children: [
      { path: '/documentatie/:onderwerp?', element: <Documentatie /> },
      { path: '/', element: <Spots /> },
      { path: '/spot-toevoegen', element: <ReelStreamer /> },
      { path: '/lokale-media', element: <LokaleMedia /> },
      { path: '/torznab-search', element: <TorznabSearch /> },
      { path: '/mijn-voorkeuren', element: <Navigate to="/persoonlijke-instellingen?tab=pluginvoorkeuren" replace /> },
      { path: '/detail/:id', element: <Detail /> },
      { path: '/afspelen/:id', element: <Speler /> },
      { path: '/gebruikers', element: <Gebruikers /> },
      { path: '/api-sleutels', element: <Navigate to="/persoonlijke-instellingen?tab=api-sleutels" replace /> },
      { path: '/nzb/:id', element: <Nzb /> },
      { path: '/downloads', element: <Downloaded /> },
      { path: '/meldingen', element: <Meldingen /> },
      { path: '/wensen', element: <Wensen /> },
      { path: '/titel/:soort/:id', element: <Titel /> },
      { path: '/persoon/:id', element: <Persoon /> },
      ...['/instellingen', '/persoonlijke-instellingen', '/plugins', '/plugins/:id', '/status'].map((path) => ({ path, element: <OudScherm /> })),
      { path: '/bibliotheek', element: <Navigate to="/plugins" replace /> },
      { path: '/404', element: <Page404 /> },
    ],
  },
]

const otherPages: RouteObject[] = [{ path: '/documentatie/alles', element: <Documentatie alles /> }, { path: '/speler/:id', element: <Speler los /> }]

export const routes: RouteObject[] = [...appPages, ...authPages, ...otherPages]
