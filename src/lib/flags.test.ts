import { describe, expect, it } from 'vitest'
import { emptyCommitteeState } from './committeeState'
import { flagsFor } from './flags'
import { addMotion } from './motions'
import { addItem, CRISIS_STAGES, moveItem, STALE_AFTER_MS } from './pipeline'

const T0 = 1_000_000

describe('flagsFor', () => {
  it('shows nothing for a quiet committee', () => {
    expect(flagsFor(emptyCommitteeState())).toEqual([])
  })

  it('flags motions for chairs and tech', () => {
    const s = {
      ...emptyCommitteeState(),
      motions: addMotion([], { proposerId: null, kind: 'moderated', label: '', durationSec: 300, speakerSec: 30 }),
    }
    expect(flagsFor(s).map((f) => `${f.role}: ${f.count} ${f.text}`)).toEqual([
      'Chair: 1 open motions',
      'Tech: 1 motions to order and vote',
    ])
  })

  it('flags crisis work by role, including stuck notes', () => {
    let pipeline = addItem([], { type: 'Directive', fromId: null, title: 'a', text: '', priority: 'urgent' }, 'Ana', T0, 'a')
    pipeline = addItem(pipeline, { type: 'Directive', fromId: null, title: 'b', text: '', priority: 'normal' }, 'Ana', T0, 'b')
    pipeline = moveItem(pipeline, 'b', CRISIS_STAGES[2], 'Sam', T0)
    const s = { ...emptyCommitteeState(), kind: 'crisis' as const, pipeline }
    const flags = flagsFor(s, T0 + STALE_AFTER_MS + 1).map((f) => `${f.role}: ${f.count} ${f.text}`)
    expect(flags).toEqual([
      'Chair: 1 urgent notes',
      'Crisis director: 1 notes stuck over 10 minutes',
      'Backroom: 1 notes waiting for a response',
      'Frontroom: 1 new submissions to log and route',
    ])
  })
})
