// Each abstention lowers the denominator by one.
// Simple majority: floor(denominator / 2) + 1. Two-thirds: ceil(denominator * 2 / 3).

export interface Thresholds {
  presentAndVoting: number
  abstentions: number
  denominator: number
  simpleMajority: number
  twoThirds: number
}

export function thresholds(presentAndVoting: number, abstentions: number): Thresholds {
  const denominator = Math.max(0, presentAndVoting - abstentions)
  return {
    presentAndVoting,
    abstentions,
    denominator,
    simpleMajority: Math.floor(denominator / 2) + 1,
    twoThirds: Math.ceil((denominator * 2) / 3),
  }
}

export type Rule = 'simple' | 'two_thirds'

export function passes(votesFor: number, t: Thresholds, rule: Rule): boolean {
  return votesFor >= (rule === 'simple' ? t.simpleMajority : t.twoThirds)
}

/** Longest timed motions first; untimed motions keep entry order after them. */
export function orderMotions<T extends { duration_sec: number | null; sort_order: number }>(
  motions: T[],
): T[] {
  return [...motions].sort((a, b) => {
    const da = a.duration_sec ?? -1
    const db = b.duration_sec ?? -1
    return db - da || a.sort_order - b.sort_order
  })
}
