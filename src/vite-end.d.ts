/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// lucide-react liefert für Einzelimporte keine Typen mit.
declare module 'lucide-react/dist/esm/icons/*' {
  const icon: import('lucide-react').LucideIcon
  export default icon
}
