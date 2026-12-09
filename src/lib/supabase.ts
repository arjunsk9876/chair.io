import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null until .env.local is filled in; the app still runs local-only. */
export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null

/** Signs in with Google and comes back to `path` on this site. */
export async function signInWithGoogle(path = '/') {
  if (!supabase) throw new Error('Supabase is not configured. See .env.example.')
  // Only same-site paths, so a crafted link can't send the sign-in elsewhere.
  const safePath = path.startsWith('/') && !path.startsWith('//') ? path : '/'
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + safePath },
  })
}
