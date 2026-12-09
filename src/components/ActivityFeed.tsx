import { useEffect, useRef, useState } from 'react'
import { withFeed, type CommitteeState } from '../lib/committeeState'
import { ROLE_LABEL, unread, visibleFeed, type Actor, type FeedEntry, type FeedKind } from '../lib/feed'
import { btn, iconBtn, inputCls } from './ui'

const filters: { id: FeedKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'floor', label: 'Floor' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'announcement', label: 'Announcements' },
]

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

interface Props {
  actor: Actor
  feed: FeedEntry[]
  update: (fn: (s: CommitteeState) => CommitteeState) => void
}

/**
 * Header button with unread count, a slide-over feed with filters and announcements,
 * on-screen notices for new entries from other staff, and the unread count in the tab title.
 */
export function ActivityFeed({ actor, feed, update }: Props) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<FeedKind | 'all'>('all')
  const [lastSeenAt, setLastSeenAt] = useState(() => Date.now())
  const [notices, setNotices] = useState<FeedEntry[]>([])
  const [message, setMessage] = useState('')
  const noticed = useRef(new Set<string>())

  const fresh = unread(feed, actor, lastSeenAt)
  const count = open ? 0 : fresh.length

  // New entries from someone else become on-screen notices.
  useEffect(() => {
    const incoming = fresh.filter((e) => !noticed.current.has(e.id))
    if (!incoming.length) return
    incoming.forEach((e) => noticed.current.add(e.id))
    setNotices((n) => [...n, ...incoming].slice(-4))
    // Announcements stay until dismissed; other notices fade after a few seconds.
    // Not cleared on re-render: each notice owns its timer.
    incoming
      .filter((e) => e.kind !== 'announcement')
      .forEach((e) => window.setTimeout(() => setNotices((n) => n.filter((x) => x.id !== e.id)), 6000))
  }, [fresh])

  useEffect(() => {
    document.title = count ? `(${count}) chair.io` : 'chair.io'
  }, [count])

  useEffect(() => {
    if (open) setLastSeenAt(Date.now())
  }, [open, feed.length])

  const shown = visibleFeed(feed, actor.role, filter === 'all' ? undefined : [filter]).slice().reverse()

  return (
    <>
      <button className={`${btn} relative`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Activity
        {count > 0 && (
          <span className="ml-1 rounded-full bg-sky-600 px-1.5 text-xs text-white" aria-label={`${count} unread`}>
            {count}
          </span>
        )}
      </button>

      {open && (
        <aside
          aria-label="Activity feed"
          className="fixed top-12 right-0 bottom-0 z-20 flex w-96 max-w-full flex-col border-l border-zinc-200 bg-white p-4 shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="mb-3 flex items-center">
            <h2 className="font-semibold">Activity</h2>
            <button className={`${iconBtn} ml-auto`} aria-label="Close activity feed" onClick={() => setOpen(false)}>
              ×
            </button>
          </div>
          <form
            className="mb-3 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!message.trim()) return
              update((s) => withFeed(s, actor, 'announcement', message.trim()))
              setMessage('')
            }}
          >
            <label className="flex flex-1 flex-col text-xs">
              Announcement to the committee
              <input value={message} onChange={(e) => setMessage(e.target.value)} className={inputCls} />
            </label>
            <button className={btn}>Send</button>
          </form>
          <div role="group" aria-label="Filter activity" className="mb-3 flex flex-wrap gap-1">
            {filters.map((f) => (
              <button
                key={f.id}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded border px-2 py-0.5 text-xs dark:border-zinc-700 ${filter === f.id ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : ''}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <ol className="flex-1 space-y-2 overflow-auto text-sm" aria-label="Activity entries">
            {shown.length === 0 && <li className="text-zinc-500">Nothing yet</li>}
            {shown.map((e) => (
              <li key={e.id} className={e.kind === 'announcement' ? 'rounded bg-amber-50 p-2 dark:bg-amber-950' : ''}>
                <div className="text-xs text-zinc-500">
                  {time(e.at)} · {e.by} ({ROLE_LABEL[e.role]})
                </div>
                {e.text}
              </li>
            ))}
          </ol>
        </aside>
      )}

      <div className="fixed right-4 bottom-4 z-30 flex w-80 flex-col gap-2" aria-live="polite">
        {notices.map((n) => (
          <div
            key={n.id}
            role={n.kind === 'announcement' ? 'alert' : 'status'}
            className={`rounded border p-3 text-sm shadow ${n.kind === 'announcement' ? 'border-amber-400 bg-amber-50 dark:bg-amber-950' : 'border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900'}`}
          >
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <div className="text-xs text-zinc-500">
                  {n.kind === 'announcement' ? 'Announcement · ' : ''}
                  {n.by} ({ROLE_LABEL[n.role]})
                </div>
                {n.text}
              </div>
              <button
                className={iconBtn}
                aria-label="Dismiss notice"
                onClick={() => setNotices((list) => list.filter((x) => x.id !== n.id))}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
