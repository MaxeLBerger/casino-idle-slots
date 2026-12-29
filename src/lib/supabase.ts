import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''
const enableDemoMode = import.meta.env.VITE_ENABLE_DEMO_MODE === 'true'

// Eine Konfiguration zählt nur mit absoluter https-URL. Ein Platzhalter wie
// "your-project-url.supabase.co" lässt createClient werfen und die Seite leer.
function isValidSupabaseUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

// Check if running in demo mode (no Supabase configuration)
export const isDemoMode = !isValidSupabaseUrl(supabaseUrl) || !supabaseAnonKey || enableDemoMode

if (isDemoMode) {
  console.warn('⚠️ Casino Idle Slots running in DEMO MODE (localStorage only)')
}

// Create Supabase client only if credentials are available
// In demo mode there is no client: guard on isDemoMode / supabase before using it
export const supabase: SupabaseClient | null = isDemoMode
  ? null
  : createClient(supabaseUrl, supabaseAnonKey)

// Helper to check if backend features are available
export const hasBackendFeatures = !isDemoMode && supabase !== null
