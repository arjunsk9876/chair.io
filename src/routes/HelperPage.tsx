import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { PositionSearch } from '../components/PositionSearch'
import { btn, iconBtn, inputCls } from '../components/ui'
import { useActor } from '../hooks/useActor'
import { useCommittee } from '../hooks/useCommittee'
import { withFeed } from '../lib/committeeState'
import { addObservation } from '../lib/observations'
import type { Position } from '../lib/roster'

/** Phone-sized form for helpers to send attributed observations to the chairs. */
export function HelperPage() {
  const { committeeId = 'demo' } = useParams()
  const actor = useActor()
  const { state, update } = useCommittee(committeeId)
  const [position, setPosition] = useState<Position | null>(null)
  const [text, setText] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const activity = state.caucus?.title ?? 'General debate'
  const mine = state.observations.filter((o) => o.by === actor.name).slice(-5).reverse()
  const nameOf = (id: string) => state.positions.find((p) => p.id === id)?.name ?? 'Unknown'

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Send an observation</h1>
        <p className="text-sm text-zinc-500">
          Current activity: <strong>{activity}</strong>. Chairs review what you send.
        </p>
      </div>

      {position ? (
        <div className="flex items-center gap-2 text-lg">
          {position.name}
          <button className={iconBtn} aria-label="Change delegation" onClick={() => setPosition(null)}>
            ×
          </button>
        </div>
      ) : (
        <PositionSearch
          label="Delegation"
          placeholder={state.positions.length ? 'Type and press Enter' : 'Chairs add the roster first'}
          positions={state.positions}
          onPick={setPosition}
        />
      )}

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!position || !text.trim()) return
          update((s) =>
            withFeed(
              { ...s, observations: addObservation(s.observations, { positionId: position.id, activity, text, by: actor.name }) },
              actor,
              'floor',
              `Observation on ${position.name}`,
            ),
          )
          setSent(position.name)
          setText('')
          setPosition(null)
        }}
      >
        <label className="flex flex-col text-sm">
          Observation
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className={inputCls} />
        </label>
        <button className={`${btn} py-2 text-base`} disabled={!position || !text.trim()}>
          Send to chairs
        </button>
      </form>

      {sent && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          Sent observation on {sent}.
        </p>
      )}

      {mine.length > 0 && (
        <section aria-label="Your recent observations">
          <h2 className="mb-1 text-xs font-semibold text-zinc-500">Your recent observations</h2>
          <ul className="space-y-1 text-sm">
            {mine.map((o) => (
              <li key={o.id}>
                <strong>{nameOf(o.positionId)}</strong> · {o.activity}
                {o.reviewed && <span className="text-xs text-emerald-600"> · reviewed</span>}
                <div className="text-zinc-600 dark:text-zinc-400">{o.text}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
