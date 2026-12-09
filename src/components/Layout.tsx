import { useEffect, useState } from 'react'
import { NavLink, Outlet, useParams } from 'react-router-dom'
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
  { to: 'roster', label: 'Members' },
  { to: 'chair', label: 'Chair' },
  { to: 'tech', label: 'Tech' },
  { to: 'backroom', label: 'Backroom' },
]

export function CommitteeLayout() {
  const { committeeId } = useParams()
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-4 border-b border-zinc-200 px-4 py-2 dark:border-zinc-800">
        <NavLink to="/" className="font-semibold">
          chair.io
        </NavLink>
        <span className="text-sm text-zinc-500">{committeeId}</span>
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
        <div className="ml-auto">
          <SaveIndicator />
        </div>
      </header>
      <main className="flex-1 p-4">
        <Outlet />
      </main>
    </div>
  )
}
