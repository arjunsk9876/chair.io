import { useState } from 'react'
import { btn, iconBtn, inputCls, Panel } from '../../components/ui'
import { useActor } from '../../hooks/useActor'
import { withFeed, type CommitteeState } from '../../lib/committeeState'
import {
  markUpNext,
  moveItem,
  nextToRelease,
  removeItem,
  setStatus,
  TIMELINE_STATUSES,
  type AgendaStatus,
  type TimelineStatus,
} from '../../lib/timeline'

type Update = (fn: (s: CommitteeState) => CommitteeState) => void

const timelineStyle: Record<TimelineStatus, string> = {
  planned: '',
  ready: 'text-sky-700 dark:text-sky-400',
  released: 'text-emerald-700 dark:text-emerald-400',
  skipped: 'text-zinc-400 line-through',
}

const agendaLabel: Record<AgendaStatus, string> = { upcoming: 'Upcoming', up_next: 'Up next', done: 'Done' }

/** Crisis: planned events, each planned, ready, released or skipped. Releasing tells all staff. */
export function TimelinePanel({ state, update }: { state: CommitteeState; update: Update }) {
  const actor = useActor()
  const [title, setTitle] = useState('')
  const [arc, setArc] = useState('')
  const [details, setDetails] = useState('')
  const next = nextToRelease(state.timeline)

  const changeStatus = (id: string, status: TimelineStatus) => {
    const ev = state.timeline.find((e) => e.id === id)
    update((s) => {
      const moved = { ...s, timeline: setStatus(s.timeline, id, status) }
      // Releasing an event posts to everyone, so all staff know what the room has seen.
      return status === 'released' && ev ? withFeed(moved, actor, 'timeline', `Released to the room: ${ev.title}`) : moved
    })
  }

  return (
    <Panel title="Crisis timeline" actions={next && <span className="text-xs text-zinc-500">Next: {next.title}</span>}>
      <ol className="divide-y text-sm dark:divide-zinc-800" aria-label="Timeline events">
        {state.timeline.length === 0 && <li className="py-2 text-zinc-500">No events planned</li>}
        {state.timeline.map((e, i) => (
          <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="w-5 text-right text-zinc-400">{i + 1}</span>
            <div className="min-w-40 flex-1">
              <div className={timelineStyle[e.status]}>{e.title}</div>
              <div className="text-xs text-zinc-500">
                {e.arc && <span className="mr-2 rounded bg-zinc-100 px-1 dark:bg-zinc-800">{e.arc}</span>}
                {e.details}
              </div>
            </div>
            <label className="sr-only" htmlFor={`tl-${e.id}`}>Status of {e.title}</label>
            <select
              id={`tl-${e.id}`}
              value={e.status}
              onChange={(ev) => changeStatus(e.id, ev.target.value as TimelineStatus)}
              className="rounded border px-1 py-0.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
            >
              {TIMELINE_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            {e.status !== 'released' && (
              <button className={btn} onClick={() => changeStatus(e.id, 'released')}>
                Release
              </button>
            )}
            <button className={iconBtn} aria-label={`Move ${e.title} up`} onClick={() => update((s) => ({ ...s, timeline: moveItem(s.timeline, e.id, -1) }))}>↑</button>
            <button className={iconBtn} aria-label={`Move ${e.title} down`} onClick={() => update((s) => ({ ...s, timeline: moveItem(s.timeline, e.id, 1) }))}>↓</button>
            <button className={iconBtn} aria-label={`Remove ${e.title}`} onClick={() => update((s) => ({ ...s, timeline: removeItem(s.timeline, e.id) }))}>×</button>
          </li>
        ))}
      </ol>
      <form
        className="mt-3 grid gap-2 sm:grid-cols-[1fr_8rem]"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          const event = { id: crypto.randomUUID(), title: title.trim(), arc: arc.trim(), details: details.trim(), status: 'planned' as const }
          update((s) => ({ ...s, timeline: [...s.timeline, event] }))
          setTitle('')
          setDetails('')
        }}
      >
        <label className="flex flex-col text-xs">
          Event
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="Coup in the capital" />
        </label>
        <label className="flex flex-col text-xs">
          Arc
          <input value={arc} onChange={(e) => setArc(e.target.value)} className={inputCls} placeholder="Political" />
        </label>
        <label className="flex flex-col text-xs sm:col-span-2">
          Details
          <input value={details} onChange={(e) => setDetails(e.target.value)} className={inputCls} />
        </label>
        <button className={`${btn} sm:col-span-2`}>Add event</button>
      </form>
    </Panel>
  )
}

/** General assembly and specialized: agenda blocks marked upcoming, up next or done. */
export function AgendaPanel({ state, update }: { state: CommitteeState; update: Update }) {
  const actor = useActor()
  const [title, setTitle] = useState('')

  const mark = (id: string, status: AgendaStatus) => {
    const block = state.agenda.find((b) => b.id === id)
    update((s) => {
      const agenda = status === 'up_next' ? markUpNext(s.agenda, id) : setStatus(s.agenda, id, status)
      return block ? withFeed({ ...s, agenda }, actor, 'timeline', `Agenda: ${block.title} is ${agendaLabel[status].toLowerCase()}`) : { ...s, agenda }
    })
  }

  return (
    <Panel title="Agenda">
      <ol className="divide-y text-sm dark:divide-zinc-800" aria-label="Agenda blocks">
        {state.agenda.length === 0 && <li className="py-2 text-zinc-500">No agenda yet</li>}
        {state.agenda.map((b) => (
          <li key={b.id} className="flex items-center gap-2 py-2">
            <span className={`flex-1 ${b.status === 'done' ? 'text-zinc-400 line-through' : b.status === 'up_next' ? 'font-medium' : ''}`}>
              {b.title}
            </span>
            <div role="group" aria-label={`Status of ${b.title}`} className="flex gap-1">
              {(Object.keys(agendaLabel) as AgendaStatus[]).map((st) => (
                <button
                  key={st}
                  aria-pressed={b.status === st}
                  onClick={() => mark(b.id, st)}
                  className={`rounded border px-2 py-0.5 text-xs dark:border-zinc-700 ${b.status === st ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : ''}`}
                >
                  {agendaLabel[st]}
                </button>
              ))}
            </div>
            <button className={iconBtn} aria-label={`Move ${b.title} up`} onClick={() => update((s) => ({ ...s, agenda: moveItem(s.agenda, b.id, -1) }))}>↑</button>
            <button className={iconBtn} aria-label={`Remove ${b.title}`} onClick={() => update((s) => ({ ...s, agenda: removeItem(s.agenda, b.id) }))}>×</button>
          </li>
        ))}
      </ol>
      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          update((s) => ({ ...s, agenda: [...s.agenda, { id: crypto.randomUUID(), title: title.trim(), status: 'upcoming' }] }))
          setTitle('')
        }}
      >
        <label className="flex flex-1 flex-col text-xs">
          Agenda block
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="Topic A: Debt relief" />
        </label>
        <button className={btn}>Add block</button>
      </form>
    </Panel>
  )
}
