// General speakers list and moderated caucus queue. Pure functions: callers persist the result.

export interface SpeakersList {
  queue: string[]
  current: string | null
}

export const emptySpeakersList = (): SpeakersList => ({ queue: [], current: null })

export function gslAdd(l: SpeakersList, id: string): SpeakersList {
  if (l.queue.includes(id)) return l
  return { ...l, queue: [...l.queue, id] }
}

export function gslRemove(l: SpeakersList, id: string): SpeakersList {
  return { ...l, queue: l.queue.filter((q) => q !== id) }
}

export function gslMoveToTop(l: SpeakersList, id: string): SpeakersList {
  if (!l.queue.includes(id)) return l
  return { ...l, queue: [id, ...l.queue.filter((q) => q !== id)] }
}

export function gslMove(l: SpeakersList, id: string, delta: -1 | 1): SpeakersList {
  const i = l.queue.indexOf(id)
  const j = i + delta
  if (i === -1 || j < 0 || j >= l.queue.length) return l
  const queue = [...l.queue]
  ;[queue[i], queue[j]] = [queue[j], queue[i]]
  return { ...l, queue }
}

/** Finishes the current speaker (returned as `finished`) and calls the next one. */
export function gslCallNext(l: SpeakersList): { list: SpeakersList; finished: string | null } {
  const [next = null, ...rest] = l.queue
  return { list: { queue: rest, current: next }, finished: l.current }
}

// Moderated caucus ----------------------------------------------------------

export type EntryStatus = 'waiting' | 'speaking' | 'spoken' | 'skipped'

export interface QueueEntry {
  positionId: string
  status: EntryStatus
}

export interface Caucus {
  id: string
  title: string
  totalSec: number
  speakerSec: number
  slotCount: number
  entries: QueueEntry[]
}

export function newCaucus(id: string, title: string, totalSec: number, speakerSec: number): Caucus {
  const slotCount = speakerSec > 0 ? Math.floor(totalSec / speakerSec) : 0
  return { id, title, totalSec, speakerSec, slotCount, entries: [] }
}

/** Waiting, speaking and spoken entries hold a slot. Skipped ones give it back. */
export const usedSlots = (c: Caucus) => c.entries.filter((e) => e.status !== 'skipped').length
export const freeSlots = (c: Caucus) => Math.max(0, c.slotCount - usedSlots(c))
export const isComplete = (c: Caucus) =>
  c.slotCount > 0 && freeSlots(c) === 0 && c.entries.every((e) => e.status === 'spoken' || e.status === 'skipped')

export type AddResult = { caucus: Caucus; error?: 'already_spoken' | 'already_queued' | 'full' }

/** Each delegation may speak once per caucus; a skipped delegation can be added again. */
export function caucusAdd(c: Caucus, positionId: string): AddResult {
  const existing = c.entries.find((e) => e.positionId === positionId && e.status !== 'skipped')
  if (existing?.status === 'spoken') return { caucus: c, error: 'already_spoken' }
  if (existing) return { caucus: c, error: 'already_queued' }
  if (freeSlots(c) === 0) return { caucus: c, error: 'full' }
  const entries = c.entries.filter((e) => e.positionId !== positionId)
  return { caucus: { ...c, entries: [...entries, { positionId, status: 'waiting' }] } }
}

function setStatus(c: Caucus, positionId: string, from: EntryStatus[], to: EntryStatus): Caucus {
  return {
    ...c,
    entries: c.entries.map((e) =>
      e.positionId === positionId && from.includes(e.status) ? { ...e, status: to } : e,
    ),
  }
}

export const caucusSkip = (c: Caucus, id: string) => setStatus(c, id, ['waiting', 'speaking'], 'skipped')

/** Undo a spoken mark made by mistake; the entry goes back to waiting. */
export const caucusRestore = (c: Caucus, id: string) => setStatus(c, id, ['spoken', 'skipped'], 'waiting')

export function caucusRemove(c: Caucus, id: string): Caucus {
  return { ...c, entries: c.entries.filter((e) => !(e.positionId === id && e.status === 'waiting')) }
}

export function caucusMove(c: Caucus, id: string, delta: -1 | 1): Caucus {
  const i = c.entries.findIndex((e) => e.positionId === id && e.status === 'waiting')
  let j = i + delta
  while (j >= 0 && j < c.entries.length && c.entries[j].status !== 'waiting') j += delta
  if (i === -1 || j < 0 || j >= c.entries.length) return c
  const entries = [...c.entries]
  ;[entries[i], entries[j]] = [entries[j], entries[i]]
  return { ...c, entries }
}

/** Marks the current speaker spoken and makes the next waiting entry the speaker. */
export function caucusCallNext(c: Caucus): { caucus: Caucus; finished: string | null; next: string | null } {
  const current = c.entries.find((e) => e.status === 'speaking')
  let entries = c.entries.map((e) => (e === current ? { ...e, status: 'spoken' as const } : e))
  const nextEntry = entries.find((e) => e.status === 'waiting')
  entries = entries.map((e) => (e === nextEntry ? { ...e, status: 'speaking' as const } : e))
  return {
    caucus: { ...c, entries },
    finished: current?.positionId ?? null,
    next: nextEntry?.positionId ?? null,
  }
}

/** An extension belongs to the same caucus, so its scores and notes stay together. */
export function caucusExtend(c: Caucus, extraSec: number): Caucus {
  const totalSec = c.totalSec + extraSec
  return { ...c, totalSec, slotCount: c.speakerSec > 0 ? Math.floor(totalSec / c.speakerSec) : 0 }
}
