import { supabase, isDemoMode } from './supabase'
import type { User } from '@supabase/supabase-js'

export interface UserInfo {
  id: string
  login: string
  avatarUrl: string
  email: string
}

let userCache: UserInfo | null | undefined = undefined

export async function getCurrentUser(): Promise<UserInfo | null> {
  if (userCache !== undefined) {
    return userCache
  }

  // Demo mode: return guest user
  if (isDemoMode || !supabase) {
    userCache = {
      id: 'demo-user',
      login: 'DemoPlayer',
      avatarUrl: '',
      email: 'demo@local'
    }
    return userCache
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser()
    
    if (error || !user) {
      userCache = null
      return null
    }

    const meta = user.user_metadata as { user_name?: string; avatar_url?: string } | undefined
    userCache = {
      id: user.id,
      login: meta?.user_name || user.email?.split('@')[0] || 'Anonym',
      avatarUrl: meta?.avatar_url || '',
      email: user.email || ''
    }

    return userCache
  } catch (error) {
    console.error('[Auth] Error getting user:', error)
    userCache = null
    return null
  }
}

export async function signInWithGitHub(): Promise<boolean> {
  // Demo mode: no-op
  if (isDemoMode || !supabase) {
    console.log('[Auth] Demo mode - sign in not available')
    return false
  }

  try {
    // Determine the correct redirect URL
    // In production, always use the production URL
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    const redirectTo = isLocalhost 
      ? window.location.origin + window.location.pathname
      : 'https://maximilianhaak.de/casino-idle-slots/'
    
    console.log('[Auth] Signing in with GitHub, redirect to:', redirectTo)
    
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo
      }
    })

    if (error) {
      console.error('[Auth] GitHub sign in error:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('[Auth] Error signing in:', error)
    return false
  }
}

export async function signOut(): Promise<void> {
  // Demo mode: no-op
  if (isDemoMode || !supabase) {
    userCache = null
    return
  }

  try {
    await supabase.auth.signOut()
    userCache = null
  } catch (error) {
    console.error('[Auth] Error signing out:', error)
  }
}

export function onAuthStateChange(callback: (user: User | null) => void) {
  // Demo mode: immediate callback with demo user
  if (isDemoMode || !supabase) {
    callback(null)
    return () => {}
  }

  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    userCache = undefined
    callback(session?.user || null)
  })

  return () => subscription.unsubscribe()
}
