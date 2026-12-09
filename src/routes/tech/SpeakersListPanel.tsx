import { useState } from 'react'
import { PositionSearch } from '../../components/PositionSearch'
import { btn, iconBtn, NumberField, Panel } from '../../components/ui'
import { useActor } from '../../hooks/useActor'
import { countSpeech, withFeed, type CommitteeState } from '../../lib/committeeState'
import { gslAdd, gslCallNext, gslMove, gslMoveToTop, gslRemove } from '../../lib/speakers'

interface Props {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
  nameOf: (id: string | null) => string | null
  /** Puts a speaker on the projector clock, paused at full time. */
  showSpeaker: (name: string | null, seconds: number) => void
}

/** General speakers list. Separate from caucuses so it resumes after one, or next session. */
export function SpeakersListPanel({ state, update, nameOf, showSpeaker }: Props) {
  const actor = useActor()
  const [speakerSec, setSpeakerSec] = useState(60)
  const { queue, current } = state.gsl

  const callNext = () => {
    const { list, finished } = gslCallNext(state.gsl)
    update((s) => {
      const next = { ...countSpeech(s, finished), gsl: list }
      return list.current ? withFeed(next, actor, 'floor', `Speakers list: ${nameOf(list.current)}`) : next
    })
    showSpeaker(nameOf(list.current), speakerSec)
  }

  return (
    <Panel
      title="General speakers list"
      actions={<NumberField label="Speaker sec" value={speakerSec} onChange={setSpeakerSec} />}
    >
      <div className="mb-3 flex items-center gap-3">
        <div className="flex-1">
          <div className="text-xs text-zinc-500">Speaking</div>
          <div className="text-lg font-medium">{nameOf(current) ?? '—'}</div>
        </div>
        <button className={btn} onClick={callNext} disabled={!queue.length && !current}>
          {queue.length ? 'Call next speaker' : 'Finish speaker'}
        </button>
      </div>

      <PositionSearch
        label="Add to speakers list"
        placeholder={state.positions.length ? 'Type a position and press Enter' : 'Chairs add the roster first'}
        positions={state.positions}
        exclude={(p) => queue.includes(p.id)}
        onPick={(p) => update((s) => ({ ...s, gsl: gslAdd(s.gsl, p.id) }))}
      />

      <ol className="mt-3 divide-y text-sm dark:divide-zinc-800" aria-label="Speakers list queue">
        {queue.length === 0 && <li className="py-2 text-zinc-500">Queue is empty</li>}
        {queue.map((id, i) => (
          <li key={id} className="flex items-center gap-2 py-1.5">
            <span className="w-6 text-right text-zinc-400">{i + 1}</span>
            <span className="flex-1">{nameOf(id)}</span>
            <button className={iconBtn} aria-label={`Move ${nameOf(id)} to top`} disabled={i === 0}
              onClick={() => update((s) => ({ ...s, gsl: gslMoveToTop(s.gsl, id) }))}>⤒</button>
            <button className={iconBtn} aria-label={`Move ${nameOf(id)} up`} disabled={i === 0}
              onClick={() => update((s) => ({ ...s, gsl: gslMove(s.gsl, id, -1) }))}>↑</button>
            <button className={iconBtn} aria-label={`Move ${nameOf(id)} down`} disabled={i === queue.length - 1}
              onClick={() => update((s) => ({ ...s, gsl: gslMove(s.gsl, id, 1) }))}>↓</button>
            <button className={iconBtn} aria-label={`Remove ${nameOf(id)} from speakers list`}
              onClick={() => update((s) => ({ ...s, gsl: gslRemove(s.gsl, id) }))}>×</button>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
