import { describe, expect, it } from 'vitest'
import { countPoi, countSpeech, emptyCommitteeState, startNewSession, withFeed } from './committeeState'

describe('committee state', () => {
  it('counts speeches and points of information, never below zero', () => {
    let s = countSpeech(emptyCommitteeState(), 'br')
    s = countSpeech(s, 'br')
    s = countPoi(s, 'br', 1)
    s = countPoi(s, 'jp', -1)
    expect(s.speeches).toEqual({ br: 2 })
    expect(s.pois).toEqual({ br: 1, jp: 0 })
    expect(countSpeech(s, null)).toBe(s)
  })

  it('a new session resets attendance and counts but keeps roster, lists and notes', () => {
    const s = {
      ...emptyCommitteeState(),
      positions: [{ id: 'br', name: 'Brazil', delegate: '', removed: false }],
      attendance: { br: 'present' as const },
      speeches: { br: 3 },
      pois: { br: 1 },
      gsl: { queue: ['br'], current: null },
      delegateNotes: { br: 'Strong' },
    }
    const next = startNewSession(s)
    expect(next).toMatchObject({ attendance: {}, speeches: {}, pois: {}, gsl: { queue: ['br'] }, delegateNotes: { br: 'Strong' } })
    expect(next.positions).toHaveLength(1)
  })

  it('appends a feed entry', () => {
    const s = withFeed(emptyCommitteeState(), { name: 'Ana', role: 'chair', source: 'w' }, 'roster', 'Started a new session')
    expect(s.feed).toHaveLength(1)
    expect(s.feed[0]).toMatchObject({ by: 'Ana', kind: 'roster', restricted: false })
  })
})
