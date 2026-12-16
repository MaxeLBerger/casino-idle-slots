import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from "react-error-boundary";
import { Toaster } from 'sonner'

import App from './App.tsx'
import { LoadFailure } from './components/LoadFailure'
import { initSupabase } from './lib/supabase'
import { ErrorFallback } from './ErrorFallback.tsx'

import "./main.css"

const root = createRoot(document.getElementById('root')!)

initSupabase().then(
  () =>
    root.render(
      <ErrorBoundary FallbackComponent={ErrorFallback}>
        <App />
        {/* Ein Toast zur Zeit, unter der 64 px hohen Kopfleiste. Farben: index.css */}
        <Toaster
          theme="dark"
          position="top-center"
          visibleToasts={1}
          offset={{ top: 72 }}
          mobileOffset={{ top: 72, left: 8, right: 8 }}
        />
      </ErrorBoundary>,
    ),
  (error: unknown) => {
    console.error('[Start] Backend-Modul nicht geladen:', error)
    root.render(<LoadFailure title="Das Spiel konnte nicht geladen werden" onReload={() => window.location.reload()} />)
  },
)
