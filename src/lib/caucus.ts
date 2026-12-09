// 9 min with 30 s speeches = 18 slots. Leftover seconds are shown so the chair can decide.

export function speakerSlots(durationSec: number, speakerTimeSec: number) {
  if (speakerTimeSec <= 0) return { slots: 0, leftoverSec: durationSec }
  return {
    slots: Math.floor(durationSec / speakerTimeSec),
    leftoverSec: durationSec % speakerTimeSec,
  }
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/** "Brazil · Moderated · 9 min · 30 sec" */
export function motionSummary(
  proposer: string,
  type: string,
  durationSec: number | null,
  speakerSec: number | null,
): string {
  const parts = [proposer, type]
  if (durationSec) parts.push(`${durationSec / 60} min`)
  if (speakerSec) parts.push(`${speakerSec} sec`)
  return parts.join(' · ')
}
