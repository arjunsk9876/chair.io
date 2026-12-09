import { describe, expect, it } from 'vitest'
import {
  addItem,
  addNote,
  claimItem,
  CRISIS_STAGES,
  decideItem,
  GA_STAGES,
  isStale,
  moveItem,
  STALE_AFTER_MS,
  stagesFor,
  waitingCount,
  type PipelineItem,
} from './pipeline'

const T0 = 1_000_000
const stage = (id: string) => CRISIS_STAGES.find((s) => s.id === id)!

function logged(): PipelineItem[] {
  return addItem(
    [],
    { type: 'Directive', fromId: 'br', title: 'Seize the port', text: 'Brazil deploys the navy', priority: 'urgent' },
    'Ana',
    T0,
    'n1',
  )
}

describe('pipeline', () => {
  it('uses crisis or GA stages by committee type', () => {
    expect(stagesFor('crisis')).toBe(CRISIS_STAGES)
    expect(stagesFor('general_assembly')).toBe(GA_STAGES)
    expect(stagesFor('specialized')).toBe(GA_STAGES)
  })

  it('traces a note from receipt to decision with authorship', () => {
    let items = logged()
    items = claimItem(items, 'n1', 'Sam', T0 + 1_000)
    items = moveItem(items, 'n1', stage('frontroom_check'), 'Sam', T0 + 2_000)
    items = moveItem(items, 'n1', stage('in_backroom'), 'Sam', T0 + 3_000)
    items = addNote(items, 'n1', 'Check with crisis director', 'Lee', T0 + 4_000)
    items = decideItem(items, 'n1', 'partially_accepted', 'Lee', T0 + 5_000)
    items = moveItem(items, 'n1', stage('response_ready'), 'Lee', T0 + 6_000)

    const [n] = items
    expect(n).toMatchObject({ owner: 'Sam', stage: 'response_ready', decision: 'partially_accepted', stageEnteredAt: T0 + 6_000 })
    expect(n.history.map((h) => [h.by, h.text])).toEqual([
      ['Ana', 'Logged directive'],
      ['Sam', 'Claimed'],
      ['Sam', 'Moved to Frontroom check'],
      ['Sam', 'Moved to In backroom'],
      ['Lee', 'Check with crisis director'],
      ['Lee', 'Decision: Partially accepted'],
      ['Lee', 'Moved to Response ready'],
    ])
  })

  it('moving to the same stage changes nothing', () => {
    const items = logged()
    expect(moveItem(items, 'n1', stage('submitted'), 'Sam')).toBe(items)
  })

  it('ignores empty notes', () => {
    const items = logged()
    expect(addNote(items, 'n1', '   ', 'Sam')).toBe(items)
  })

  it('flags items waiting over 10 minutes in a watched stage', () => {
    let items = moveItem(logged(), 'n1', stage('in_backroom'), 'Sam', T0)
    expect(isStale(items[0], CRISIS_STAGES, T0 + STALE_AFTER_MS)).toBe(false)
    expect(isStale(items[0], CRISIS_STAGES, T0 + STALE_AFTER_MS + 1)).toBe(true)
    items = moveItem(items, 'n1', stage('response_ready'), 'Sam', T0)
    expect(isStale(items[0], CRISIS_STAGES, T0 + 60 * 60_000)).toBe(false)
  })

  it('counts items not yet released or declined', () => {
    let items = addItem(logged(), { type: 'Crisis note', fromId: null, title: 'b', text: '', priority: 'normal' }, 'Ana', T0, 'n2')
    expect(waitingCount(items, CRISIS_STAGES)).toBe(2)
    items = moveItem(items, 'n2', stage('released'), 'Ana')
    expect(waitingCount(items, CRISIS_STAGES)).toBe(1)
  })
})
