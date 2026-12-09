import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null until .env.local is filled in; the app still runs local-only. */
export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null

export async function signInWithGoogle() {
  if (!supabase) throw new Error('Supabase is not configured. See .env.example.')
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
}
