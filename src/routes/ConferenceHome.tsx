import { Link } from 'react-router-dom'
import { signInWithGoogle, supabase } from '../lib/supabase'

// TODO(milestone 2): load conferences and committees from Supabase, staff invites, roster import.
const demoCommittees = [
  { id: 'demo-ga', name: 'General Assembly (demo)', type: 'General assembly' },
  { id: 'demo-crisis', name: 'Crisis Cabinet (demo)', type: 'Crisis' },
]

export function ConferenceHome() {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">chair.io</h1>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={!supabase}
          className="rounded border px-3 py-1 text-sm disabled:opacity-50 dark:border-zinc-700"
          title={supabase ? undefined : 'Fill in .env.local to enable sign-in'}
        >
          Sign in with Google
        </button>
      </div>
      <h2 className="mb-2 text-sm font-medium text-zinc-500">Committees</h2>
      <ul className="divide-y rounded border dark:divide-zinc-800 dark:border-zinc-800">
        {demoCommittees.map((c) => (
          <li key={c.id} className="flex items-center justify-between p-3">
            <div>
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-zinc-500">{c.type}</div>
            </div>
            <div className="flex gap-3 text-sm">
              <Link className="underline" to={`/c/${c.id}/roster`}>Members</Link>
              <Link className="underline" to={`/c/${c.id}/chair`}>Chair</Link>
              <Link className="underline" to={`/c/${c.id}/tech`}>Tech</Link>
              <Link className="underline" to={`/c/${c.id}/backroom`}>Backroom</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
