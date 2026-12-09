import { useParams } from 'react-router-dom'
import { useClock } from '../hooks/useClock'
import { formatClock } from '../lib/caucus'

// Room-facing. Receives only speaker display name and clock state; never scores, notes or feed.
export function ProjectorPage() {
  const { committeeId = 'demo' } = useParams()
  const { state, remaining } = useClock(committeeId)
  const low = remaining <= 10_000 && remaining > 0
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-black text-white">
      <div className="text-[6vw] font-medium">{state.speaker_name ?? '—'}</div>
      <div
        className={`font-mono text-[22vw] leading-none tabular-nums ${remaining === 0 ? 'text-red-500' : low ? 'text-amber-400' : ''}`}
      >
        {formatClock(remaining)}
      </div>
      {!state.running && remaining > 0 && <div className="text-[2vw] text-zinc-500">Paused</div>}
    </div>
  )
}
