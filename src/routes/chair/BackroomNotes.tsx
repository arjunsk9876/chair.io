import { useState } from 'react'
import { labelForDecision, stagesFor, type PipelineItem } from '../../lib/pipeline'
import type { CommitteeState } from '../../lib/committeeState'

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** Chairs read the same crisis and paper records the backroom works on, privately. */
export function BackroomNotes({ state, nameOf }: { state: CommitteeState; nameOf: (id: string | null) => string | null }) {
  const stages = stagesFor(state.kind)
  const [openId, setOpenId] = useState<string | null>(null)
  const stageLabel = (id: string) => stages.find((s) => s.id === id)?.label ?? id
  const items = [...state.pipeline].reverse()

  if (items.length === 0) return <p className="text-sm text-zinc-500">Nothing logged in the backroom yet.</p>

  const open = items.find((i) => i.id === openId) ?? null

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-zinc-500">
          <tr>
            <th className="p-2">Item</th>
            <th className="p-2">From</th>
            <th className="p-2">Stage</th>
            {state.kind === 'crisis' && <th className="p-2">Decision</th>}
            <th className="p-2">Owner</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i: PipelineItem) => (
            <tr key={i.id} className={`border-t border-zinc-100 dark:border-zinc-900 ${openId === i.id ? 'bg-sky-50 dark:bg-sky-950' : ''}`}>
              <th scope="row" className="p-2 text-left font-normal">
                <button className="text-left hover:underline" onClick={() => setOpenId(i.id)}>
                  {i.title}
                  <span className="block text-xs text-zinc-500">{i.type}{i.priority === 'urgent' && ' · urgent'}</span>
                </button>
              </th>
              <td className="p-2">{nameOf(i.fromId) ?? '—'}</td>
              <td className="p-2">{stageLabel(i.stage)}</td>
              {state.kind === 'crisis' && <td className="p-2">{labelForDecision(i.decision)}</td>}
              <td className="p-2">{i.owner ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {open && (
        <section aria-label={open.title} className="rounded border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <h2 className="font-semibold">{open.title}</h2>
          <p className="text-xs text-zinc-500">
            {open.type} · from {nameOf(open.fromId) ?? 'unknown'} · {stageLabel(open.stage)}
          </p>
          {open.text && <p className="mt-2 whitespace-pre-wrap">{open.text}</p>}
          {open.response && (
            <div className="mt-3">
              <div className="text-xs font-semibold text-zinc-500">Response</div>
              <p className="whitespace-pre-wrap">{open.response}</p>
            </div>
          )}
          <ol className="mt-3 space-y-1 text-xs" aria-label="History">
            {[...open.history].reverse().map((h, n) => (
              <li key={n}>
                <span className="text-zinc-500">{time(h.at)} · {h.by}:</span> {h.text}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}
