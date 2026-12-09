import { iconBtn } from '../../components/ui'
import type { CommitteeState } from '../../lib/committeeState'
import { markReviewed, type Observation } from '../../lib/observations'

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export function ObservationList({
  items,
  nameOf,
  onToggle,
  showPosition = true,
}: {
  items: Observation[]
  nameOf: (id: string | null) => string | null
  onToggle: (id: string, reviewed: boolean) => void
  showPosition?: boolean
}) {
  if (items.length === 0) return <p className="text-sm text-zinc-500">No observations</p>
  return (
    <ul className="divide-y text-sm dark:divide-zinc-800" aria-label="Observations">
      {[...items].reverse().map((o) => (
        <li key={o.id} className={`flex gap-2 py-2 ${o.reviewed ? 'text-zinc-500' : ''}`}>
          <div className="flex-1">
            <div className="text-xs text-zinc-500">
              {showPosition && <strong className="text-zinc-700 dark:text-zinc-300">{nameOf(o.positionId)} · </strong>}
              {o.activity} · {o.by} · {time(o.at)}
            </div>
            {o.text}
          </div>
          <button className={iconBtn} onClick={() => onToggle(o.id, !o.reviewed)}>
            {o.reviewed ? 'Unmark' : 'Mark reviewed'}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** All helper observations for the committee, newest first. */
export function ObservationsPanel({
  state,
  update,
  nameOf,
}: {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
  nameOf: (id: string | null) => string | null
}) {
  return (
    <div className="max-w-3xl">
      <p className="mb-3 text-sm text-zinc-500">
        Helpers send these from <code>/helper</code> on their phones. Open a delegation in Feedback to see its observations beside your notes.
      </p>
      <ObservationList
        items={state.observations}
        nameOf={nameOf}
        onToggle={(id, reviewed) => update((s) => ({ ...s, observations: markReviewed(s.observations, id, reviewed) }))}
      />
    </div>
  )
}
