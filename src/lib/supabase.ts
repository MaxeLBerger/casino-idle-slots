import type { SupabaseClient } from '@supabase/supabase-js'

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

// Der Client wird nur im Backend-Modus nachgeladen (eigener Chunk) und steht nach
// initSupabase() bereit. Im Demo-Modus gibt es keinen: vor Gebrauch auf isDemoMode / supabase prüfen.
export let supabase: SupabaseClient | null = null

/**
 * Vor dem ersten Render aufrufen. Schlägt das Nachladen fehl, darf die App nicht starten:
 * ohne Client gälte jeder Spieler als neu.
 */
export async function initSupabase(): Promise<void> {
  if (isDemoMode || supabase) return
  const { createClient } = await import('@/lib/supabase-client')
  supabase = createClient(supabaseUrl, supabaseAnonKey)
}

// Helper to check if backend features are available
export const hasBackendFeatures = !isDemoMode
