import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PositionSearch } from '../components/PositionSearch'
import { btn, iconBtn, inputCls, Panel } from '../components/ui'
import { useCommittee } from '../hooks/useCommittee'
import { withFeed } from '../lib/committeeState'
import { AgendaPanel, TimelinePanel } from './backroom/PlanPanels'
import { useActor } from '../hooks/useActor'
import {
  addItem,
  addNote,
  claimItem,
  decideItem,
  isStale,
  labelForDecision,
  moveItem,
  releaseClaim,
  setResponse,
  stagesFor,
  typesFor,
  waitingCount,
  type CommitteeKind,
  type Decision,
  type PipelineItem,
  type Priority,
  type Stage,
} from '../lib/pipeline'
import type { Position } from '../lib/roster'

const priorityStyle: Record<Priority, string> = {
  low: 'text-zinc-500',
  normal: '',
  urgent: 'text-red-600 font-semibold',
}

function useNow(ms = 15_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

const minutes = (ms: number) => `${Math.max(0, Math.floor(ms / 60_000))}m`

function LogForm({
  kind,
  positions,
  onLog,
}: {
  kind: CommitteeKind
  positions: Position[]
  onLog: (n: Parameters<typeof addItem>[1]) => void
}) {
  const types = typesFor(kind)
  const [type, setType] = useState<string>(types[0])
  const [from, setFrom] = useState<Position | null>(null)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [priority, setPriority] = useState<Priority>('normal')

  useEffect(() => setType(types[0]), [types])

  return (
    <Panel title={kind === 'crisis' ? 'Log a crisis note' : 'Log a paper'}>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col text-xs">
          Type
          <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {from ? (
          <div className="flex flex-col text-xs">
            From
            <div className="mt-1 flex items-center gap-2 py-1 text-base">
              {from.name}
              <button className={iconBtn} aria-label="Change sender" onClick={() => setFrom(null)}>×</button>
            </div>
          </div>
        ) : (
          <PositionSearch label="From" placeholder="Type and press Enter" positions={positions} onPick={setFrom} />
        )}
      </div>
      <form
        className="mt-2 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          onLog({ type, fromId: from?.id ?? null, title: title.trim(), text: text.trim(), priority })
          setTitle('')
          setText('')
          setFrom(null)
          setPriority('normal')
        }}
      >
        <label className="flex flex-col text-xs">
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </label>
        <label className="flex flex-col text-xs">
          Text
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={inputCls} />
        </label>
        <div className="flex items-end gap-2">
          <label className="flex flex-col text-xs">
            Priority
            <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <button className={btn}>Log</button>
        </div>
      </form>
    </Panel>
  )
}

function ItemDetail({
  item,
  kind,
  stages,
  me,
  nameOf,
  apply,
  onClose,
}: {
  item: PipelineItem
  kind: CommitteeKind
  stages: Stage[]
  me: string
  nameOf: (id: string | null) => string | null
  /** Applies a change; `feed` text, if given, goes to the activity feed. */
  apply: (fn: (items: PipelineItem[]) => PipelineItem[], feed?: string) => void
  onClose: () => void
}) {
  const [note, setNote] = useState('')
  const i = stages.findIndex((s) => s.id === item.stage)
  const next = stages[i + 1]
  const prev = stages[i - 1]

  return (
    <Panel
      title={item.title}
      actions={
        <button className={iconBtn} aria-label="Close details" onClick={onClose}>
          ×
        </button>
      }
    >
      <p className="text-xs text-zinc-500">
        {item.type} · from {nameOf(item.fromId) ?? 'unknown'} ·{' '}
        <span className={priorityStyle[item.priority]}>{item.priority}</span>
      </p>
      {item.text && <p className="mt-2 whitespace-pre-wrap text-sm">{item.text}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span>Owner: {item.owner ?? 'nobody'}</span>
        {item.owner === me ? (
          <button className={btn} onClick={() => apply((items) => releaseClaim(items, item.id, me), `Unclaimed: ${item.title}`)}>Unclaim</button>
        ) : (
          <button className={btn} onClick={() => apply((items) => claimItem(items, item.id, me), `Claimed: ${item.title}`)}>Claim</button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        {prev && (
          <button className={btn} onClick={() => apply((items) => moveItem(items, item.id, prev, me), `${item.title} → ${prev.label}`)}>
            ← {prev.label}
          </button>
        )}
        {next && (
          <button className={btn} onClick={() => apply((items) => moveItem(items, item.id, next, me), `${item.title} → ${next.label}`)}>
            {next.label} →
          </button>
        )}
        <label className="flex flex-col text-xs">
          Stage
          <select
            value={item.stage}
            onChange={(e) => {
              const s = stages.find((x) => x.id === e.target.value)
              if (s) apply((items) => moveItem(items, item.id, s, me), `${item.title} → ${s.label}`)
            }}
            className={inputCls}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>
        {kind === 'crisis' && (
          <label className="flex flex-col text-xs">
            Decision
            <select
              value={item.decision}
              onChange={(e) => {
                const d = e.target.value as Decision
                apply((items) => decideItem(items, item.id, d, me), `${item.title}: ${labelForDecision(d)}`)
              }}
              className={inputCls}
            >
              {(['pending', 'accepted', 'partially_accepted', 'declined'] as Decision[]).map((d) => (
                <option key={d} value={d}>{labelForDecision(d)}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {kind === 'crisis' && (
        <label className="mt-3 flex flex-col text-xs">
          Response
          <textarea
            key={item.id}
            defaultValue={item.response}
            rows={3}
            onBlur={(e) => e.target.value !== item.response && apply((items) => setResponse(items, item.id, e.target.value, me))}
            className={inputCls}
          />
        </label>
      )}

      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          apply((items) => addNote(items, item.id, note, me))
          setNote('')
        }}
      >
        <label className="flex flex-1 flex-col text-xs">
          Add a note
          <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
        </label>
        <button className={btn}>Add</button>
      </form>

      <ol className="mt-3 space-y-1 text-xs" aria-label="History">
        {[...item.history].reverse().map((h, n) => (
          <li key={n}>
            <span className="text-zinc-500">
              {new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {h.by}:
            </span>{' '}
            {h.text}
          </li>
        ))}
      </ol>
    </Panel>
  )
}

export function Backroom() {
  const { committeeId = 'demo' } = useParams()
  const { state, update, nameOf } = useCommittee(committeeId)
  const actor = useActor()
  const me = actor.name
  const [openId, setOpenId] = useState<string | null>(null)
  const now = useNow()
  const stages = stagesFor(state.kind)
  const apply = (fn: (items: PipelineItem[]) => PipelineItem[], feed?: string) =>
    update((s) => {
      const next = { ...s, pipeline: fn(s.pipeline) }
      // Crisis notes stay backroom-only; GA papers are visible to all staff.
      return feed ? withFeed(next, actor, 'pipeline', feed, s.kind === 'crisis') : next
    })

  const open = state.pipeline.find((i) => i.id === openId) ?? null
  const stale = state.pipeline.filter((i) => isStale(i, stages, now)).length

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          Committee type
          <select
            value={state.kind}
            onChange={(e) => update((s) => ({ ...s, kind: e.target.value as CommitteeKind }))}
            className="rounded border px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="crisis">Crisis</option>
            <option value="general_assembly">General assembly</option>
            <option value="specialized">Specialized</option>
          </select>
        </label>
        <span>Waiting {waitingCount(state.pipeline, stages)}</span>
        {stale > 0 && <span className="font-medium text-red-600">{stale} over 10 minutes</span>}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          {stages.map((s) => {
            const items = state.pipeline.filter((i) => i.stage === s.id)
            return (
              <section key={s.id} aria-label={s.label} className="min-h-48 rounded border border-zinc-200 p-2 dark:border-zinc-800">
                <h2 className="mb-2 text-xs font-semibold text-zinc-500">
                  {s.label} ({items.length})
                </h2>
                <ul className="flex flex-col gap-2">
                  {items.map((i) => {
                    const late = isStale(i, stages, now)
                    return (
                      <li key={i.id}>
                        <button
                          onClick={() => setOpenId(i.id)}
                          aria-pressed={openId === i.id}
                          className={`w-full rounded border p-2 text-left text-xs ${late ? 'border-red-500 bg-red-50 dark:bg-red-950' : 'border-zinc-200 dark:border-zinc-700'} ${openId === i.id ? 'ring-2 ring-sky-500' : ''}`}
                        >
                          <div className="font-medium">{i.title}</div>
                          <div className="text-zinc-500">
                            {i.type} · {nameOf(i.fromId) ?? '—'}
                          </div>
                          <div className="mt-1 flex justify-between">
                            <span className={priorityStyle[i.priority]}>{i.priority}</span>
                            <span>{i.owner ?? 'unclaimed'} · {minutes(now - i.stageEnteredAt)}</span>
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>

        <div className="flex flex-col gap-4">
          {open && (
            <ItemDetail
              item={open}
              kind={state.kind}
              stages={stages}
              me={me}
              nameOf={nameOf}
              apply={apply}
              onClose={() => setOpenId(null)}
            />
          )}
          <LogForm
            kind={state.kind}
            positions={state.positions}
            onLog={(n) => apply((items) => addItem(items, n, me), `Logged ${n.type.toLowerCase()}: ${n.title}`)}
          />
          {state.kind === 'crisis' ? (
            <TimelinePanel state={state} update={update} />
          ) : (
            <AgendaPanel state={state} update={update} />
          )}
        </div>
      </div>
    </div>
  )
}
