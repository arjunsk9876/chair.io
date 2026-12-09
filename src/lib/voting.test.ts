import { describe, expect, it } from 'vitest'
import { orderMotions, passes, thresholds } from './voting'

describe('thresholds', () => {
  // Table from the release plan.
  it.each([
    [50, 0, 50, 26, 34],
    [50, 4, 46, 24, 31],
    [50, 10, 40, 21, 27],
  ])('%i present, %i abstain → d=%i, simple=%i, 2/3=%i', (p, a, d, simple, twoThirds) => {
    expect(thresholds(p, a)).toEqual({
      presentAndVoting: p,
      abstentions: a,
      denominator: d,
      simpleMajority: simple,
      twoThirds,
    })
  })

  it('never goes below zero', () => {
    expect(thresholds(3, 5).denominator).toBe(0)
  })

  it('applies the chosen rule', () => {
    const t = thresholds(50, 4)
    expect(passes(24, t, 'simple')).toBe(true)
    expect(passes(23, t, 'simple')).toBe(false)
    expect(passes(31, t, 'two_thirds')).toBe(true)
    expect(passes(30, t, 'two_thirds')).toBe(false)
  })
})

describe('orderMotions', () => {
  it('puts the longest timed motion first and keeps entry order for ties and untimed', () => {
    const ordered = orderMotions([
      { id: 'a', duration_sec: 300, sort_order: 0 },
      { id: 'b', duration_sec: null, sort_order: 1 },
      { id: 'c', duration_sec: 540, sort_order: 2 },
      { id: 'd', duration_sec: 300, sort_order: 3 },
    ])
    expect(ordered.map((m) => m.id)).toEqual(['c', 'a', 'd', 'b'])
  })
})
