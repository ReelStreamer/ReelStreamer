import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { neemOudeNaamOver } from './oudeNaam'

import 'node-waves/dist/waves.css'
// Lettertype van het Glass-thema; meegeleverd, dus ook zonder internet.
import '@fontsource/open-sans/300.css'
import '@fontsource/open-sans/400.css'
import '@fontsource/open-sans/600.css'
import '@fontsource/open-sans/700.css'
import '@/assets/webfonts/smartadmin/scss/sa-icons.scss'
import '@/assets/sass/smartapp.scss'
import '@/reelstreamer.css'
import { HashRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AppWrapper from '@/components/AppWrapper.tsx'
import Splash from '@/components/Splash'
import WebclientFoutgrens from '@/components/WebclientFoutgrens'
import { herlaadWebclientEenmaal } from './webclientHerstel'
import { Taalweergave } from './taal'

neemOudeNaamOver()
window.addEventListener('vite:preloadError', () => herlaadWebclientEenmaal(import.meta.url, window))

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 10_000 } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
    <HashRouter>
      <Taalweergave>
        <WebclientFoutgrens>
          <Suspense fallback={<Splash />}>
            <AppWrapper>
              <App />
            </AppWrapper>
          </Suspense>
        </WebclientFoutgrens>
      </Taalweergave>
    </HashRouter>
    </QueryClientProvider>
  </StrictMode>,
)
