// Motions on the floor. The chair recognizes motions; the operator enters only what the
// dashboard acts on. Exact wording stays in the committee's Google Doc.

import { passes, thresholds, type Rule } from './voting'

export type MotionKind = 'moderated' | 'unmoderated' | 'other'
export type FloorStatus = 'pending' | 'passed' | 'failed' | 'not_voted'

export interface Tally {
  votesFor: number
  against: number
  abstain: number
  presentAndVoting: number
  rule: Rule
  at: number
}

export interface FloorMotion {
  id: string
  proposerId: string | null
  kind: MotionKind
  /** Topic for a caucus, or the motion itself for "other" (e.g. "Close debate"). */
  label: string
  durationSec: number | null
  speakerSec: number | null
  status: FloorStatus
  tally: Tally | null
  /** Earlier tallies replaced by corrections, oldest first. */
  corrections: Tally[]
}

export interface NewMotion {
  proposerId: string | null
  kind: MotionKind
  label: string
  durationSec: number | null
  speakerSec: number | null
}

export const pending = (motions: FloorMotion[]) => motions.filter((m) => m.status === 'pending')

/**
 * Inserts a motion among the pending ones, longest timed motion first. Ties and untimed
 * motions keep entry order. The chair can still reorder by hand afterwards.
 */
export function addMotion(motions: FloorMotion[], m: NewMotion, id: string = crypto.randomUUID()): FloorMotion[] {
  const motion: FloorMotion = { ...m, id, status: 'pending', tally: null, corrections: [] }
  const dur = (x: { durationSec: number | null }) => x.durationSec ?? -1
  const settled = motions.filter((x) => x.status !== 'pending')
  const queue = pending(motions)
  const at = queue.findIndex((x) => dur(x) < dur(motion))
  queue.splice(at === -1 ? queue.length : at, 0, motion)
  return [...settled, ...queue]
}

export function moveMotion(motions: FloorMotion[], id: string, delta: -1 | 1): FloorMotion[] {
  const settled = motions.filter((x) => x.status !== 'pending')
  const queue = pending(motions)
  const i = queue.findIndex((x) => x.id === id)
  const j = i + delta
  if (i === -1 || j < 0 || j >= queue.length) return motions
  ;[queue[i], queue[j]] = [queue[j], queue[i]]
  return [...settled, ...queue]
}

export function removeMotion(motions: FloorMotion[], id: string): FloorMotion[] {
  return motions.filter((m) => !(m.id === id && m.status === 'pending'))
}

export function tallyResult(t: Omit<Tally, 'at'>) {
  const th = thresholds(t.presentAndVoting, t.abstain)
  return { thresholds: th, passed: passes(t.votesFor, th, t.rule) }
}

/**
 * Records a vote. A passing motion becomes the business and every other pending motion
 * leaves the voting queue as not voted. Returns the motion that passed, if any.
 */
export function recordVote(
  motions: FloorMotion[],
  id: string,
  tally: Tally,
): { motions: FloorMotion[]; passed: FloorMotion | null } {
  const target = motions.find((m) => m.id === id)
  if (!target || target.status !== 'pending') return { motions, passed: null }
  const { passed } = tallyResult(tally)
  const next = motions.map((m): FloorMotion => {
    if (m.id === id) return { ...m, status: passed ? 'passed' : 'failed', tally }
    if (passed && m.status === 'pending') return { ...m, status: 'not_voted' }
    return m
  })
  return { motions: next, passed: passed ? (next.find((m) => m.id === id) ?? null) : null }
}

/** Replaces a mistaken tally. The old one is kept in the motion's corrections. */
export function correctVote(motions: FloorMotion[], id: string, tally: Tally): FloorMotion[] {
  return motions.map((m) => {
    if (m.id !== id || !m.tally) return m
    const { passed } = tallyResult(tally)
    return { ...m, tally, status: passed ? 'passed' : 'failed', corrections: [...m.corrections, m.tally] }
  })
}

/** Puts a motion that never came to a vote back on the floor. */
export function returnToFloor(motions: FloorMotion[], id: string): FloorMotion[] {
  const m = motions.find((x) => x.id === id)
  if (!m || m.status !== 'not_voted') return motions
  return addMotion(motions.filter((x) => x.id !== id), m, m.id).map((x) =>
    x.id === id ? { ...x, corrections: m.corrections } : x,
  )
}

/** Clears settled motions off the floor once the chair moves on. */
export const clearSettled = (motions: FloorMotion[]) => pending(motions)
