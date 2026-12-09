import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useCommitteeContext } from '../hooks/useCommittee'
import { unreviewed } from '../lib/observations'
import { active } from '../lib/roster'
import { AwardsPanel } from './chair/AwardsPanel'
import { BackroomNotes } from './chair/BackroomNotes'
import { FeedbackGrid } from './chair/FeedbackGrid'
import { ObservationsPanel } from './chair/ObservationsPanel'
import { RosterPanel } from './chair/RosterPanel'
import { StaffPanel } from './chair/StaffPanel'
import { ConflictsPanel } from './chair/ConflictsPanel'
import { useSession } from '../lib/sync/account'

type View = 'feedback' | 'observations' | 'roster' | 'backroom' | 'awards' | 'conflicts' | 'staff'

/** Chairs' private workspace: feedback, roster and attendance, backroom records and awards. */
export function ChairWorkspace() {
  const { committeeId = 'demo' } = useParams()
  const { state, update, nameOf, sync } = useCommitteeContext()
  const { session } = useSession()
  const shared = sync !== 'local'
  const [view, setView] = useState<View>(() => (active(state.positions).length ? 'feedback' : 'roster'))

  const newObs = unreviewed(state.observations).length
  const views: { id: View; label: string }[] = [
    { id: 'feedback', label: 'Feedback' },
    { id: 'observations', label: `Observations${newObs ? ` (${newObs} new)` : ''}` },
    { id: 'roster', label: 'Roster and attendance' },
    { id: 'backroom', label: state.kind === 'crisis' ? 'Crisis notes' : 'Papers' },
    { id: 'awards', label: 'Awards' },
    ...(state.conflicts.length
      ? [{ id: 'conflicts' as View, label: `Edit conflicts (${state.conflicts.length})` }]
      : []),
    ...(shared ? [{ id: 'staff' as View, label: 'Staff' }] : []),
  ]

  return (
    <div>
      <div role="tablist" aria-label="Chair views" className="mb-4 flex flex-wrap gap-1">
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
      {view === 'feedback' && (
        <FeedbackGrid state={state} update={update} onOpenRoster={() => setView('roster')} />
      )}
      {view === 'observations' && <ObservationsPanel state={state} update={update} nameOf={nameOf} />}
      {view === 'roster' && <RosterPanel state={state} update={update} />}
      {view === 'backroom' && <BackroomNotes state={state} nameOf={nameOf} />}
      {view === 'awards' && <AwardsPanel state={state} update={update} />}
      {view === 'conflicts' && <ConflictsPanel state={state} update={update} nameOf={nameOf} />}
      {view === 'staff' && shared && <StaffPanel committeeId={committeeId} myUserId={session?.user.id} />}
    </div>
  )
}
