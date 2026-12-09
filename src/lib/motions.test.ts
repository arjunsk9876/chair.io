import { describe, expect, it } from 'vitest'
import {
  addMotion,
  clearSettled,
  correctVote,
  moveMotion,
  pending,
  recordVote,
  removeMotion,
  returnToFloor,
  type FloorMotion,
  type NewMotion,
  type Tally,
} from './motions'

const mod = (label: string, min: number, sec = 30): NewMotion => ({
  proposerId: null,
  kind: 'moderated',
  label,
  durationSec: min * 60,
  speakerSec: sec,
})
const other = (label: string): NewMotion => ({ proposerId: null, kind: 'other', label, durationSec: null, speakerSec: null })

const tally = (votesFor: number, against: number, abstain = 0, presentAndVoting = 50): Tally => ({
  votesFor,
  against,
  abstain,
  presentAndVoting,
  rule: 'simple',
  at: 0,
})

function floor(...ms: NewMotion[]): FloorMotion[] {
  return ms.reduce<FloorMotion[]>((acc, m, i) => addMotion(acc, m, `m${i}`), [])
}

describe('motion order', () => {
  it('puts the longest timed motion first, ties and untimed in entry order', () => {
    const f = floor(mod('A', 5), other('Close debate'), mod('B', 10), mod('C', 5))
    expect(pending(f).map((m) => m.label)).toEqual(['B', 'A', 'C', 'Close debate'])
  })

  it('lets the chair reorder by hand and remove a motion', () => {
    let f = floor(mod('A', 10), mod('B', 5))
    f = moveMotion(f, 'm1', -1)
    expect(pending(f).map((m) => m.label)).toEqual(['B', 'A'])
    f = removeMotion(f, 'm1')
    expect(pending(f).map((m) => m.label)).toEqual(['A'])
  })
})

describe('voting', () => {
  it('a failed motion leaves the rest on the floor', () => {
    const f = floor(mod('A', 10), mod('B', 5))
    const r = recordVote(f, 'm0', tally(20, 30))
    expect(r.passed).toBeNull()
    expect(r.motions.map((m) => [m.label, m.status])).toEqual([
      ['A', 'failed'],
      ['B', 'pending'],
    ])
  })

  it('the first passing motion becomes the business; the rest are not voted', () => {
    const f = floor(mod('A', 10), mod('B', 5), mod('C', 3))
    const r = recordVote(f, 'm0', tally(30, 20))
    expect(r.passed?.label).toBe('A')
    expect(r.motions.map((m) => m.status)).toEqual(['passed', 'not_voted', 'not_voted'])
    // Voting again on the same motion does nothing: no second caucus.
    expect(recordVote(r.motions, 'm0', tally(30, 20)).passed).toBeNull()
  })

  it('uses the denominator after abstentions', () => {
    const f = floor(mod('A', 10))
    // 50 present, 4 abstain: denominator 46, simple majority 24.
    expect(recordVote(f, 'm0', tally(23, 23, 4)).passed).toBeNull()
    expect(recordVote(f, 'm0', tally(24, 22, 4)).passed?.label).toBe('A')
  })

  it('corrects a tally and keeps the old one', () => {
    let f = recordVote(floor(mod('A', 10)), 'm0', tally(20, 30)).motions
    f = correctVote(f, 'm0', tally(30, 20))
    expect(f[0].status).toBe('passed')
    expect(f[0].corrections).toHaveLength(1)
    expect(f[0].corrections[0].votesFor).toBe(20)
  })

  it('returns a not-voted motion to the floor and clears settled ones', () => {
    let f = recordVote(floor(mod('A', 10), mod('B', 5)), 'm0', tally(30, 20)).motions
    f = returnToFloor(f, 'm1')
    expect(pending(f).map((m) => m.label)).toEqual(['B'])
    expect(clearSettled(f).map((m) => m.label)).toEqual(['B'])
  })
})
