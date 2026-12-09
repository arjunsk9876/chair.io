import { useEffect, useRef, useState } from 'react'
import { PositionSearch } from '../../components/PositionSearch'
import { inputCls } from '../../components/ui'
import { countPoi, type CommitteeState } from '../../lib/committeeState'
import { forPosition, markReviewed } from '../../lib/observations'
import { ObservationList } from './ObservationsPanel'
import { active, type Position } from '../../lib/roster'
import type { AttendanceStatus } from '../../lib/types'

// TODO(milestone 4): scores to Supabase with authorship; individual and shared modes; helpers.

type Cell = { score: number | null; note: string }
const cellKey = (positionId: string, activity: string) => `${positionId}::${activity}`
const scoresKey = (committeeId: string) => `chairio:scores:${committeeId}`

const attendanceShort: Record<AttendanceStatus, string> = {
  present: 'P',
  present_and_voting: 'PV',
  absent: 'A',
}

function useScores(committeeId: string) {
  const [cells, setCells] = useState<Record<string, Cell>>(() => {
    try {
      return JSON.parse(localStorage.getItem(scoresKey(committeeId)) ?? '{}') as Record<string, Cell>
    } catch {
      return {}
    }
  })
  useEffect(() => localStorage.setItem(scoresKey(committeeId), JSON.stringify(cells)), [committeeId, cells])
  return [cells, setCells] as const
}

interface Props {
  committeeId: string
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
  onOpenRoster: () => void
}

/** Scoring and feedback on every position, by activity. */
export function FeedbackGrid({ committeeId, state, update, onOpenRoster }: Props) {
  const [cells, setCells] = useScores(committeeId)
  const [activities, setActivities] = useState<string[]>(['General debate'])
  const caucusTitle = state.caucus?.title
  const allActivities = caucusTitle && !activities.includes(caucusTitle) ? [...activities, caucusTitle] : activities
  const [current, setCurrent] = useState(allActivities[allActivities.length - 1])
  const [open, setOpen] = useState<Position | null>(null)
  const [newActivity, setNewActivity] = useState('')
  const noteRef = useRef<HTMLTextAreaElement>(null)

  // Bring a newly opened caucus into view.
  useEffect(() => {
    if (caucusTitle) setCurrent(caucusTitle)
  }, [caucusTitle])

  const members = active(state.positions)

  const openPosition = (p: Position) => {
    setOpen(p)
    queueMicrotask(() => noteRef.current?.focus())
  }

  const cell = open ? (cells[cellKey(open.id, current)] ?? { score: null, note: '' }) : null
  const updateCell = (patch: Partial<Cell>) => {
    if (!open) return
    const k = cellKey(open.id, current)
    setCells((c) => ({ ...c, [k]: { ...(c[k] ?? { score: null, note: '' }), ...patch } }))
  }

  if (members.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No one on the roster yet.{' '}
        <button className="underline" onClick={onOpenRoster}>
          Add the committee’s positions
        </button>{' '}
        to start scoring.
      </p>
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="overflow-auto rounded border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 bg-white p-2 text-left dark:bg-zinc-950">Position</th>
              <th className="p-2 text-left text-xs font-normal text-zinc-500" title="Attendance">Att.</th>
              <th className="p-2 text-left text-xs font-normal text-zinc-500" title="Speeches this session">Sp.</th>
              <th className="p-2 text-left text-xs font-normal text-zinc-500" title="Points of information this session">POI</th>
              {allActivities.map((a) => (
                <th
                  key={a}
                  className={`p-2 text-left font-medium ${a === current ? 'bg-sky-50 dark:bg-sky-950' : ''}`}
                >
                  <button onClick={() => setCurrent(a)} aria-pressed={a === current}>
                    {a}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((p) => (
              <tr key={p.id} className="border-t border-zinc-100 dark:border-zinc-900">
                <th scope="row" className="sticky left-0 bg-white p-2 text-left font-normal dark:bg-zinc-950">
                  <button className="text-left hover:underline" onClick={() => openPosition(p)}>
                    {p.name}
                    {p.delegate && <span className="block text-xs text-zinc-500">{p.delegate}</span>}
                  </button>
                </th>
                <td className="p-2 text-xs text-zinc-500">
                  {state.attendance[p.id] ? attendanceShort[state.attendance[p.id]] : '–'}
                </td>
                <td className="p-2 text-xs">{state.speeches[p.id] ?? 0}</td>
                <td className="p-2 text-xs">{state.pois[p.id] ?? 0}</td>
                {allActivities.map((a) => {
                  const c = cells[cellKey(p.id, a)]
                  return (
                    <td key={a} className={`p-2 ${a === current ? 'bg-sky-50 dark:bg-sky-950' : ''}`}>
                      {c?.score ?? ''}
                      {c?.note ? ' ✎' : ''}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <aside className="flex flex-col gap-3">
        <PositionSearch
          label="Find delegation"
          placeholder="Type “Bra” and press Enter"
          positions={state.positions}
          onPick={openPosition}
        />

        {open && cell && (
          <div className="rounded border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="font-medium">{open.name}</div>
            {open.delegate && <div className="text-xs text-zinc-500">{open.delegate}</div>}
            <div className="mb-2 text-xs text-zinc-500">{current}</div>
            <label className="flex flex-col text-xs">
              Score (blank ≠ 0)
              <input
                type="number"
                min={0}
                max={10}
                value={cell.score ?? ''}
                onChange={(e) => updateCell({ score: e.target.value === '' ? null : Number(e.target.value) })}
                className={`${inputCls} w-20`}
              />
            </label>
            <label className="mt-2 flex flex-col text-xs">
              Note
              <textarea
                ref={noteRef}
                value={cell.note}
                onChange={(e) => updateCell({ note: e.target.value })}
                rows={4}
                className={inputCls}
              />
            </label>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <span>Points of information: {state.pois[open.id] ?? 0}</span>
              <button className="rounded border px-2 dark:border-zinc-700" aria-label={`Remove point of information for ${open.name}`}
                onClick={() => update((s) => countPoi(s, open.id, -1))}>−</button>
              <button className="rounded border px-2 dark:border-zinc-700" aria-label={`Add point of information for ${open.name}`}
                onClick={() => update((s) => countPoi(s, open.id, 1))}>+</button>
            </div>
            <label className="mt-3 flex flex-col text-xs">
              Private note on {open.name} (all activities)
              <textarea
                key={open.id}
                defaultValue={state.delegateNotes[open.id] ?? ''}
                rows={2}
                onBlur={(e) => {
                  const text = e.target.value
                  if (text !== (state.delegateNotes[open.id] ?? ''))
                    update((s) => ({ ...s, delegateNotes: { ...s.delegateNotes, [open.id]: text } }))
                }}
                className={inputCls}
              />
            </label>
            {forPosition(state.observations, open.id).length > 0 && (
              <div className="mt-3">
                <div className="mb-1 text-xs font-semibold text-zinc-500">Helper observations</div>
                <ObservationList
                  items={forPosition(state.observations, open.id)}
                  nameOf={() => open.name}
                  showPosition={false}
                  onToggle={(id, reviewed) => update((s) => ({ ...s, observations: markReviewed(s.observations, id, reviewed) }))}
                />
              </div>
            )}
          </div>
        )}

        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const name = newActivity.trim()
            if (!name || allActivities.includes(name)) return
            setActivities((a) => [...a, name])
            setCurrent(name)
            setNewActivity('')
          }}
        >
          <label className="flex flex-1 flex-col text-xs">
            New scoring column
            <input value={newActivity} onChange={(e) => setNewActivity(e.target.value)} placeholder="Unmod 1" className={inputCls} />
          </label>
          <button className="rounded border px-3 py-1 text-sm dark:border-zinc-700">Add</button>
        </form>
      </aside>
    </div>
  )
}
