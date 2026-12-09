import { useState } from 'react'
import { useActor } from '../../hooks/useActor'
import { startNewSession, withFeed, type CommitteeState } from '../../lib/committeeState'
import {
  active,
  addPositions,
  countAttendance,
  parsePositions,
  setRemoved,
  updatePosition,
  type Position,
} from '../../lib/roster'
import type { AttendanceStatus } from '../../lib/types'

const input =
  'mt-1 rounded border px-2 py-1 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
const btn = 'rounded border px-3 py-1 text-sm dark:border-zinc-700'

const statuses: { id: AttendanceStatus; label: string; short: string }[] = [
  { id: 'present', label: 'Present', short: 'P' },
  { id: 'present_and_voting', label: 'Present and voting', short: 'PV' },
  { id: 'absent', label: 'Absent', short: 'A' },
]

interface Props {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
}

/** Chairs add the committee's positions and delegates and take attendance. */
export function RosterPanel({ state, update }: Props) {
  const actor = useActor()
  const [name, setName] = useState('')
  const [delegate, setDelegate] = useState('')
  const [paste, setPaste] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [lastRemoved, setLastRemoved] = useState<Position | null>(null)

  const members = active(state.positions)
  const counts = countAttendance(state.positions, state.attendance)

  const add = (entries: { name: string; delegate?: string }[]) => {
    const r = addPositions(state.positions, entries)
    update((s) =>
      r.added.length
        ? withFeed({ ...s, positions: addPositions(s.positions, entries).positions }, actor, 'roster', `Added to roster: ${r.added.join(', ')}`)
        : s,
    )
    setMessage(
      `Added ${r.added.length}` + (r.duplicates.length ? ` · skipped duplicates: ${r.duplicates.join(', ')}` : ''),
    )
  }

  const remove = (p: Position) => {
    update((s) => ({ ...s, positions: setRemoved(s.positions, p.id, true) }))
    setLastRemoved(p)
  }

  const setStatus = (id: string, status: AttendanceStatus) =>
    update((s) => ({ ...s, attendance: { ...s.attendance, [id]: status } }))

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <aside className="flex flex-col gap-6">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            add([{ name, delegate }])
            setName('')
            setDelegate('')
          }}
        >
          <h2 className="text-sm font-semibold">Add a position</h2>
          <label className="flex flex-col text-xs text-zinc-500">
            Position
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Brazil, or Minister of Defence"
              className={input}
            />
          </label>
          <label className="flex flex-col text-xs text-zinc-500">
            Delegate name (optional)
            <input value={delegate} onChange={(e) => setDelegate(e.target.value)} className={input} />
          </label>
          <button className={btn}>Add position</button>
        </form>

        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const rows = parsePositions(paste)
            if (rows.length) add(rows)
            setPaste('')
          }}
        >
          <h2 className="text-sm font-semibold">Paste a list</h2>
          <label className="flex flex-col text-xs text-zinc-500">
            One per line. Paste two columns from Sheets, or write “Position, Delegate”.
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              rows={6}
              className={input}
              placeholder={'Brazil\tAna Silva\nJapan\tKenji Sato\nKenya'}
            />
          </label>
          <button className={btn}>Add list</button>
        </form>

        {message && (
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
            {message}
          </p>
        )}
      </aside>

      <section>
        <div className="mb-3 flex flex-wrap items-center gap-4 text-sm">
          <h2 className="font-semibold">Roster ({members.length})</h2>
          <span>Present {counts.presentTotal}</span>
          <span>Voting {counts.present_and_voting}</span>
          <span>Absent {counts.absent}</span>
          {counts.unmarked > 0 && <span className="text-amber-600">Unmarked {counts.unmarked}</span>}
          <button
            className={`${btn} ml-auto`}
            onClick={() => {
              if (confirm('Start a new session? Attendance and speech counts reset. The roster and the speakers list stay.'))
                update((s) => withFeed(startNewSession(s), actor, 'roster', 'Started a new session'))
            }}
          >
            New session
          </button>
        </div>

        {lastRemoved && (
          <div className="mb-3 flex items-center gap-3 rounded bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-900">
            Removed {lastRemoved.name}
            <button
              className="underline"
              onClick={() => {
                update((s) => ({ ...s, positions: setRemoved(s.positions, lastRemoved.id, false) }))
                setLastRemoved(null)
              }}
            >
              Undo
            </button>
          </div>
        )}

        {members.length === 0 ? (
          <p className="text-sm text-zinc-500">No one on the roster yet. Add positions on the left.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500">
              <tr>
                <th className="p-2">Position</th>
                <th className="p-2">Delegate</th>
                <th className="p-2">Attendance</th>
                <th className="p-2">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((p) => (
                <tr key={p.id} className="border-t border-zinc-100 dark:border-zinc-900">
                  <th scope="row" className="p-2 text-left font-medium">
                    {p.name}
                  </th>
                  <td className="p-2">
                    <input
                      aria-label={`Delegate for ${p.name}`}
                      defaultValue={p.delegate}
                      onBlur={(e) =>
                        e.target.value !== p.delegate &&
                        update((s) => ({ ...s, positions: updatePosition(s.positions, p.id, { delegate: e.target.value.trim() }) }))
                      }
                      className="w-full rounded border border-transparent bg-transparent px-1 hover:border-zinc-300 focus:border-zinc-400 dark:hover:border-zinc-700"
                    />
                  </td>
                  <td className="p-2">
                    <div role="group" aria-label={`Attendance for ${p.name}`} className="flex gap-1">
                      {statuses.map((st) => {
                        const on = state.attendance[p.id] === st.id
                        return (
                          <button
                            key={st.id}
                            title={st.label}
                            aria-label={st.label}
                            aria-pressed={on}
                            onClick={() => setStatus(p.id, st.id)}
                            className={`rounded border px-2 py-0.5 text-xs dark:border-zinc-700 ${on ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : ''}`}
                          >
                            {st.short}
                          </button>
                        )
                      })}
                    </div>
                  </td>
                  <td className="p-2 text-right">
                    <button
                      aria-label={`Remove ${p.name}`}
                      className="text-zinc-400 hover:text-red-600"
                      onClick={() => remove(p)}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
