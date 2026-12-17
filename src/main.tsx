import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from "react-error-boundary";
import { Toaster } from 'sonner'

import App from './App.tsx'
import { LoadFailure } from './components/LoadFailure'
import { initSupabase } from './lib/supabase'
import { ErrorFallback } from './ErrorFallback.tsx'

import "./main.css"

const TOAST_TOP = 'calc(var(--hud-h) + 8px)'

const root = createRoot(document.getElementById('root')!)

initSupabase().then(
  () =>
    root.render(
      <ErrorBoundary FallbackComponent={ErrorFallback}>
        <App />
        {/* Ein Toast zur Zeit, 8 px unter der Kopfleiste (Höhe --hud-h). Farben: index.css */}
        <Toaster
          theme="dark"
          position="top-center"
          visibleToasts={1}
          offset={{ top: TOAST_TOP }}
          mobileOffset={{ top: TOAST_TOP, left: 8, right: 8 }}
        />
      </ErrorBoundary>,
    ),
  (error: unknown) => {
    console.error('[Start] Backend-Modul nicht geladen:', error)
    root.render(<LoadFailure title="Das Spiel konnte nicht geladen werden" onReload={() => window.location.reload()} />)
  },
)
