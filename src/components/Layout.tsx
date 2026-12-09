import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom'
import { ActorContext, windowSource } from '../hooks/useActor'
import { CommitteeContext, useCommittee, type SyncState } from '../hooks/useCommittee'
import { signInWithGoogle } from '../lib/supabase'
import { useStaffName } from '../hooks/useStaffName'
import type { Actor, Role } from '../lib/feed'
import { ActivityFeed } from './ActivityFeed'
import { NameGate } from './NameGate'
import { onPendingChange, pendingCount } from '../lib/outbox'

function SaveIndicator({ sync }: { sync: SyncState }) {
  const [pending, setPending] = useState(pendingCount)
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const unsub = onPendingChange(setPending)
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      unsub()
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  const shared = sync !== 'local'
  const label = !online
    ? `Offline · ${shared ? `${pending} saved on device` : 'saved on device'}`
    : !shared
      ? 'Saved on this device'
      : sync === 'connecting'
        ? 'Connecting…'
        : sync === 'offline'
          ? `Reconnecting · ${pending} saved on device`
          : pending
            ? `${pending} saving…`
            : 'All changes saved'
  return (
    <span
      role="status"
      className={`rounded px-2 py-1 text-xs ${online ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100' : 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100'}`}
    >
      {label}
    </span>
  )
}

/** Shown instead of a shared committee to someone who can't load it. */
function AccessGate({ sync }: { sync: 'signed_out' | 'no_access' }) {
  return (
    <div className="mx-auto mt-16 max-w-sm space-y-3 text-center">
      {sync === 'signed_out' ? (
        <>
          <p>Sign in to open this committee.</p>
          <button type="button" className="rounded bg-zinc-900 px-3 py-1.5 text-white dark:bg-zinc-100 dark:text-zinc-900" onClick={() => void signInWithGoogle(window.location.pathname)}>
            Sign in with Google
          </button>
        </>
      ) : (
        <>
          <p>You don't have access to this committee.</p>
          <p className="text-sm text-zinc-500">Ask a chair or conference leadership to invite the email you signed in with.</p>
          <NavLink to="/" className="text-sm underline">Back to your committees</NavLink>
        </>
      )}
    </div>
  )
}

const tabs = [
  { to: 'chair', label: 'Chair' },
  { to: 'tech', label: 'Tech' },
  { to: 'backroom', label: 'Backroom' },
]

const roles: Role[] = ['chair', 'tech', 'backroom', 'helper']

export function CommitteeLayout() {
  const { committeeId = 'demo' } = useParams()
  const { pathname } = useLocation()
  const [name, setName] = useStaffName()
  const committee = useCommittee(committeeId)
  const { state, update } = committee
  const segment = pathname.split('/').filter(Boolean).pop() as Role
  const role: Role = roles.includes(segment) ? segment : 'chair'
  const actor = useMemo<Actor>(() => ({ name, role, source: windowSource() }), [name, role])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-4 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
        <NavLink to="/" className="font-semibold">
          chair.io
        </NavLink>
        <span className="text-sm text-zinc-500">{committeeId}</span>
        {role !== 'helper' && (
        <nav className="flex gap-1">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `rounded px-3 py-1 text-sm ${isActive ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'}`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        )}
        <div className="ml-auto flex items-center gap-3">
          {name && (
            <span className="text-xs text-zinc-500">
              {name}{' '}
              <button className="underline" onClick={() => setName('')}>
                change
              </button>
            </span>
          )}
          <SaveIndicator sync={committee.sync} />
          {name && <ActivityFeed actor={actor} feed={state.feed} update={update} />}
        </div>
      </header>
      <main className="flex-1 p-4">
        {committee.sync === 'signed_out' || committee.sync === 'no_access' ? (
          <AccessGate sync={committee.sync} />
        ) : name ? (
          <CommitteeContext.Provider value={committee}>
            <ActorContext.Provider value={actor}>
              <Outlet />
            </ActorContext.Provider>
          </CommitteeContext.Provider>
        ) : (
          <NameGate onSave={setName} />
        )}
      </main>
    </div>
  )
}
