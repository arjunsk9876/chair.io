import { describe, expect, it } from 'vitest'
import { formatClock, motionSummary, speakerSlots } from './caucus'

describe('speakerSlots', () => {
  it('gives 18 slots for 9 minutes at 30 seconds', () => {
    expect(speakerSlots(540, 30)).toEqual({ slots: 18, leftoverSec: 0 })
  })

  it('reports leftover seconds when the duration does not divide evenly', () => {
    expect(speakerSlots(600, 45)).toEqual({ slots: 13, leftoverSec: 15 })
  })

  it('handles a zero speaker time', () => {
    expect(speakerSlots(300, 0)).toEqual({ slots: 0, leftoverSec: 300 })
  })
})

describe('formatClock', () => {
  it.each([
    [30_000, '0:30'],
    [29_001, '0:30'],
    [9 * 60_000, '9:00'],
    [0, '0:00'],
    [-500, '0:00'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatClock(ms)).toBe(text)
  })
})

describe('motionSummary', () => {
  it('matches the short entry format', () => {
    expect(motionSummary('Brazil', 'Moderated', 540, 30)).toBe('Brazil · Moderated · 9 min · 30 sec')
  })
})
