import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { btn, inputCls } from '../components/ui'
import { loadCommittee } from '../lib/committeeState'
import { createCommittee, KIND_LABEL, loadCommittees, saveCommittees, type CommitteeEntry } from '../lib/committees'
import { flagsFor } from '../lib/flags'
import type { CommitteeKind } from '../lib/pipeline'
import { signInWithGoogle, supabase } from '../lib/supabase'
import { SharedCommittees } from './home/SharedCommittees'
import { signOut, useSession } from '../lib/sync/account'

export function Flags({ id }: { id: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [])
  const flags = flagsFor(loadCommittee(id), now)
  if (!flags.length) return <div className="text-xs text-zinc-400">Nothing waiting</div>
  return (
    <ul className="flex flex-wrap gap-1 text-xs" aria-label="Waiting">
      {flags.map((f) => (
        <li
          key={`${f.role}-${f.text}`}
          className={`rounded px-1.5 py-0.5 ${f.urgent ? 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100' : 'bg-zinc-100 dark:bg-zinc-800'}`}
        >
          {f.role}: {f.count} {f.text}
        </li>
      ))}
    </ul>
  )
}

export function ConferenceHome() {
  const [committees, setCommittees] = useState<CommitteeEntry[]>(loadCommittees)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CommitteeKind>('general_assembly')

  useEffect(() => saveCommittees(committees), [committees])
  const { session } = useSession()

  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">chair.io</h1>
        {session ? (
          <span className="text-sm text-zinc-500">
            {session.user.email}{' '}
            <button type="button" className="underline" onClick={() => void signOut()}>
              Sign out
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={!supabase}
            className="rounded border px-3 py-1 text-sm disabled:opacity-50 dark:border-zinc-700"
            title={supabase ? undefined : 'Fill in .env.local to enable sign-in'}
          >
            Sign in with Google
          </button>
        )}
      </div>

      {session && <SharedCommittees userId={session.user.id} />}

      <h2 className="mb-2 text-sm font-medium text-zinc-500">{session ? 'On this device only' : 'Committees'}</h2>
      {committees.length === 0 ? (
        <p className="mb-4 text-sm text-zinc-500">No committees yet. Add the first one below.</p>
      ) : (
        <ul className="mb-6 divide-y rounded border dark:divide-zinc-800 dark:border-zinc-800">
          {committees.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-zinc-500">{KIND_LABEL[c.kind]}</div>
                </div>
                <div className="flex gap-3 text-sm">
                  <Link className="underline" to={`/c/${c.id}/chair`}>Chair</Link>
                  <Link className="underline" to={`/c/${c.id}/tech`}>Tech</Link>
                  <Link className="underline" to={`/c/${c.id}/backroom`}>Backroom</Link>
                  <Link className="underline" to={`/c/${c.id}/helper`}>Helper</Link>
                </div>
              </div>
              <Flags id={c.id} />
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          setCommittees((list) => createCommittee(list, name, kind))
          setName('')
        }}
      >
        <label className="flex flex-1 flex-col text-xs">
          Committee name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="UN Security Council" className={inputCls} />
        </label>
        <label className="flex flex-col text-xs">
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value as CommitteeKind)} className={inputCls}>
            {(Object.keys(KIND_LABEL) as CommitteeKind[]).map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </select>
        </label>
        <button className={btn}>Add committee</button>
      </form>
    </div>
  )
}
