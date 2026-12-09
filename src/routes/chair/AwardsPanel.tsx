import { useState } from 'react'
import { btn, inputCls } from '../../components/ui'
import { useActor } from '../../hooks/useActor'
import type { CommitteeState } from '../../lib/committeeState'

/**
 * One awards section per committee. Chairs record their decisions however they choose;
 * the dashboard does not suggest, rank or compare, and nothing here reaches the room.
 */
export function AwardsPanel({
  state,
  update,
}: {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
}) {
  const actor = useActor()
  const [draft, setDraft] = useState(state.awards?.text ?? '')
  const saved = state.awards?.text ?? ''

  return (
    <form
      className="flex max-w-2xl flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        update((s) => ({ ...s, awards: { text: draft, by: actor.name, at: Date.now() } }))
      }}
    >
      <label className="flex flex-col text-sm font-medium">
        Award decisions
        <span className="text-xs font-normal text-zinc-500">
          Private to chairs. Review the feedback grid and observations together, then record what you decide.
        </span>
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={12} className={`${inputCls} font-normal`} />
      </label>
      <div className="flex items-center gap-3">
        <button className={btn} disabled={draft === saved}>
          Save
        </button>
        {state.awards && (
          <span className="text-xs text-zinc-500">
            Last saved by {state.awards.by} at{' '}
            {new Date(state.awards.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        {draft !== saved && <span className="text-xs text-amber-600">Unsaved changes</span>}
      </div>
    </form>
  )
}
