import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom'
import { ActorContext, windowSource } from '../hooks/useActor'
import { useCommittee } from '../hooks/useCommittee'
import { useStaffName } from '../hooks/useStaffName'
import type { Actor, Role } from '../lib/feed'
import { ActivityFeed } from './ActivityFeed'
import { NameGate } from './NameGate'
import { onPendingChange, pendingCount } from '../lib/outbox'

function SaveIndicator() {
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
  const label = !online
    ? `Offline · ${pending} saved on device`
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
  const { state, update } = useCommittee(committeeId)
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
          <SaveIndicator />
          {name && <ActivityFeed actor={actor} feed={state.feed} update={update} />}
        </div>
      </header>
      <main className="flex-1 p-4">
        {name ? (
          <ActorContext.Provider value={actor}>
            <Outlet />
          </ActorContext.Provider>
        ) : (
          <NameGate onSave={setName} />
        )}
      </main>
    </div>
  )
}
