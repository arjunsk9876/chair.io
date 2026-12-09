import type { CrisisStage } from '../lib/types'

// TODO(milestone 5): pipeline items from Supabase, claim/move/decline, decisions, timeline.
const stages: { id: CrisisStage; label: string }[] = [
  { id: 'submitted', label: 'Submitted' },
  { id: 'frontroom_check', label: 'Frontroom check' },
  { id: 'in_backroom', label: 'In backroom' },
  { id: 'response_ready', label: 'Response ready' },
  { id: 'released', label: 'Released' },
  { id: 'declined', label: 'Declined' },
]

export const STALE_AFTER_MS = 10 * 60 * 1000

export function Backroom() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {stages.map((s) => (
        <section
          key={s.id}
          className="min-h-48 rounded border border-zinc-200 p-2 dark:border-zinc-800"
        >
          <h2 className="mb-2 text-xs font-semibold text-zinc-500">{s.label}</h2>
          <p className="text-xs text-zinc-400">No items</p>
        </section>
      ))}
    </div>
  )
}
