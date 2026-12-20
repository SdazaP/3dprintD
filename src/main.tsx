import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/manrope'
import './index.css'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'
import NegocioProvider from './negocio/NegocioProvider'
import { followSystemTheme } from './lib/theme'
import { registerServiceWorker } from './pwa/pwa'

registerServiceWorker()
followSystemTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <RequireAuth>
          <NegocioProvider>
            <App />
          </NegocioProvider>
        </RequireAuth>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
