import { useState } from 'react'
import { PositionSearch } from '../../components/PositionSearch'
import { btn, iconBtn, inputCls, NumberField, Panel } from '../../components/ui'
import { speakerSlots } from '../../lib/caucus'
import { useActor } from '../../hooks/useActor'
import { countSpeech, withFeed, type CommitteeState } from '../../lib/committeeState'
import {
  caucusAdd,
  caucusCallNext,
  caucusExtend,
  caucusMove,
  caucusRemove,
  caucusRestore,
  caucusSkip,
  freeSlots,
  isComplete,
  newCaucus,
  usedSlots,
  type EntryStatus,
} from '../../lib/speakers'

interface Props {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
  nameOf: (id: string | null) => string | null
  showSpeaker: (name: string | null, seconds: number) => void
}

const statusStyle: Record<EntryStatus, string> = {
  waiting: '',
  speaking: 'bg-sky-50 font-medium dark:bg-sky-950',
  spoken: 'text-zinc-400 line-through',
  skipped: 'text-zinc-400 italic',
}

const addErrors = {
  already_spoken: 'has already spoken in this caucus',
  already_queued: 'is already in the queue',
  full: 'cannot be added: every slot is taken',
} as const

function OpenCaucusForm({ onOpen }: { onOpen: (title: string, totalSec: number, speakerSec: number) => void }) {
  const [title, setTitle] = useState('')
  const [min, setMin] = useState(9)
  const [sec, setSec] = useState(30)
  const { slots, leftoverSec } = speakerSlots(min * 60, sec)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onOpen(title.trim() || 'Moderated caucus', min * 60, sec)
      }}
    >
      <label className="flex flex-col text-xs">
        Topic
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Climate finance" className={inputCls} />
      </label>
      <div className="flex gap-3">
        <NumberField label="Total minutes" value={min} onChange={setMin} />
        <NumberField label="Speaker seconds" value={sec} onChange={setSec} />
      </div>
      <p className="text-sm">
        <span className="text-2xl font-semibold">{slots}</span> slots
        {leftoverSec > 0 && <span className="text-amber-600"> · {leftoverSec}s left over</span>}
      </p>
      <button className={btn} disabled={slots === 0}>
        Open caucus
      </button>
    </form>
  )
}

export function CaucusPanel({ state, update, nameOf, showSpeaker }: Props) {
  const actor = useActor()
  const [error, setError] = useState<string | null>(null)
  const [extendSec, setExtendSec] = useState(60)
  const c = state.caucus

  if (!c) {
    return (
      <Panel id="caucus" title="Moderated caucus">
        <OpenCaucusForm
          onOpen={(title, totalSec, speakerSec) =>
            update((s) =>
              withFeed({ ...s, caucus: newCaucus(crypto.randomUUID(), title, totalSec, speakerSec) }, actor, 'floor', `Opened moderated caucus: ${title}`),
            )
          }
        />
      </Panel>
    )
  }

  const callNext = () => {
    const r = caucusCallNext(c)
    update((s) => {
      const next = { ...countSpeech(s, r.finished), caucus: r.caucus }
      return r.next ? withFeed(next, actor, 'floor', `Caucus speaker: ${nameOf(r.next)}`) : withFeed(next, actor, 'floor', `Caucus speakers list complete: ${c.title}`)
    })
    showSpeaker(nameOf(r.next), c.speakerSec)
  }

  const speaking = c.entries.find((e) => e.status === 'speaking')
  const hasWaiting = c.entries.some((e) => e.status === 'waiting')
  const done = isComplete(c)

  return (
    <Panel
      id="caucus"
      title={`Moderated caucus · ${c.title}`}
      actions={
        <button
          className={btn}
          onClick={() => {
            if (confirm('Close this caucus?')) update((s) => withFeed({ ...s, caucus: null }, actor, 'floor', `Closed caucus: ${c.title}`))
          }}
        >
          Close
        </button>
      }
    >
      <div className="mb-3 flex items-center gap-3 text-sm">
        <span>
          <strong>{usedSlots(c)}</strong> of {c.slotCount} slots used · {freeSlots(c)} free · {c.speakerSec}s each
        </span>
        <button className={`${btn} ml-auto`} onClick={callNext} disabled={!speaking && !hasWaiting}>
          {hasWaiting ? 'Call next' : 'Finish speaker'}
        </button>
      </div>

      {done && (
        <div role="status" className="mb-3 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          Speakers list complete. Move on or extend.
        </div>
      )}

      <PositionSearch
        label="Add to caucus"
        placeholder="Type a position and press Enter"
        positions={state.positions}
        exclude={(p) => c.entries.some((e) => e.positionId === p.id && e.status !== 'skipped')}
        onPick={(p) => {
          const r = caucusAdd(c, p.id)
          setError(r.error ? `${p.name} ${addErrors[r.error]}` : null)
          if (!r.error) update((s) => ({ ...s, caucus: r.caucus }))
        }}
      />
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}

      <ol className="mt-3 divide-y text-sm dark:divide-zinc-800" aria-label="Caucus queue">
        {c.entries.length === 0 && <li className="py-2 text-zinc-500">No speakers yet</li>}
        {c.entries.map((e, i) => {
          const name = nameOf(e.positionId)
          const set = (fn: typeof caucusSkip) => update((s) => (s.caucus ? { ...s, caucus: fn(s.caucus, e.positionId) } : s))
          return (
            <li key={`${e.positionId}-${i}`} className={`flex items-center gap-2 px-1 py-1.5 ${statusStyle[e.status]}`}>
              <span className="w-6 text-right text-zinc-400 no-underline">{i + 1}</span>
              <span className="flex-1">{name}</span>
              <span className="text-xs text-zinc-500 no-underline">{e.status}</span>
              {e.status === 'waiting' && (
                <>
                  <button className={iconBtn} aria-label={`Move ${name} up`} onClick={() => update((s) => s.caucus ? { ...s, caucus: caucusMove(s.caucus, e.positionId, -1) } : s)}>↑</button>
                  <button className={iconBtn} aria-label={`Move ${name} down`} onClick={() => update((s) => s.caucus ? { ...s, caucus: caucusMove(s.caucus, e.positionId, 1) } : s)}>↓</button>
                  <button className={iconBtn} aria-label={`Remove ${name} from caucus`} onClick={() => set(caucusRemove)}>×</button>
                </>
              )}
              {(e.status === 'waiting' || e.status === 'speaking') && (
                <button className={iconBtn} onClick={() => set(caucusSkip)}>Skip</button>
              )}
              {(e.status === 'spoken' || e.status === 'skipped') && (
                <button
                  className={iconBtn}
                  aria-label={`Restore ${name}`}
                  onClick={() =>
                    update((s) =>
                      s.caucus
                        ? { ...countSpeech(s, e.status === 'spoken' ? e.positionId : null, -1), caucus: caucusRestore(s.caucus, e.positionId) }
                        : s,
                    )
                  }
                >
                  Restore
                </button>
              )}
            </li>
          )
        })}
      </ol>

      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          update((s) =>
            s.caucus ? withFeed({ ...s, caucus: caucusExtend(s.caucus, extendSec) }, actor, 'floor', `Extended caucus by ${extendSec}s: ${c.title}`) : s,
          )
        }}
      >
        <NumberField label="Extend by sec" value={extendSec} onChange={setExtendSec} />
        <button className={btn}>Extend</button>
      </form>
    </Panel>
  )
}
