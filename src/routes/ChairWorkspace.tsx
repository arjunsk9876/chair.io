import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useCommittee } from '../hooks/useCommittee'
import { active } from '../lib/roster'
import { FeedbackGrid } from './chair/FeedbackGrid'
import { RosterPanel } from './chair/RosterPanel'

type View = 'feedback' | 'roster'

/** Chairs' private workspace: scoring and feedback, plus the roster and attendance they manage. */
export function ChairWorkspace() {
  const { committeeId = 'demo' } = useParams()
  const { state, update } = useCommittee(committeeId)
  const [view, setView] = useState<View>(() => (active(state.positions).length ? 'feedback' : 'roster'))

  const views: { id: View; label: string }[] = [
    { id: 'feedback', label: 'Feedback' },
    { id: 'roster', label: 'Roster and attendance' },
  ]

  return (
    <div>
      <div role="tablist" aria-label="Chair views" className="mb-4 flex gap-1">
        {views.map((v) => (
          <button
            key={v.id}
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={`rounded border px-3 py-1 text-sm dark:border-zinc-700 ${view === v.id ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : ''}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      {view === 'feedback' ? (
        <FeedbackGrid committeeId={committeeId} state={state} onOpenRoster={() => setView('roster')} />
      ) : (
        <RosterPanel state={state} update={update} />
      )}
    </div>
  )
}
