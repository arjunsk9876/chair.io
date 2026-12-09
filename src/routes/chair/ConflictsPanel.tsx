import type { CommitteeState } from '../../lib/committeeState'

interface Props {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
  nameOf: (id: string | null) => string | null
}

const show = (v: unknown) => {
  const inner = (v as { v?: unknown } | null)?.v ?? v
  if (inner && typeof inner === 'object' && 'score' in inner) {
    const c = inner as { score: number | null; note: string }
    return `${c.score ?? 'blank'}${c.note ? ` · ${c.note}` : ''}`
  }
  return JSON.stringify(inner)
}

/** Two chairs changed the same score at once. Both values are kept until a chair picks one. */
export function ConflictsPanel({ state, update, nameOf }: Props) {
  const resolve = (id: string, useOther: boolean) =>
    update((s) => {
      const c = s.conflicts.find((x) => x.id === id)
      if (!c) return s
      const rest = { ...s, conflicts: s.conflicts.filter((x) => x.id !== id) }
      if (!useOther || c.collection !== 'scores') return rest
      const value = (c.other as { v: CommitteeState['scores'][string] }).v
      return { ...rest, scores: { ...rest.scores, [c.item_id]: value } }
    })

  if (!state.conflicts.length) return <p className="text-sm text-zinc-500">No edit conflicts.</p>
  return (
    <ul className="max-w-2xl divide-y rounded border text-sm dark:divide-zinc-800 dark:border-zinc-800" aria-label="Edit conflicts">
      {state.conflicts.map((c) => {
        const [positionId, activity] = c.item_id.split('::')
        return (
          <li key={c.id} className="space-y-2 p-3">
            <div className="font-medium">
              {nameOf(positionId) ?? 'Unknown'} · {activity}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded border px-2 py-1 dark:border-zinc-700" onClick={() => resolve(c.id, false)}>
                Keep {c.kept_by || 'saved'}: {show(c.kept)}
              </button>
              <button type="button" className="rounded border px-2 py-1 dark:border-zinc-700" onClick={() => resolve(c.id, true)}>
                Use {c.other_by || 'other'}: {show(c.other)}
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
