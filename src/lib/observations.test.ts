import { describe, expect, it } from 'vitest'
import { addObservation, forPosition, markReviewed, unreviewed } from './observations'

describe('observations', () => {
  it('records the helper, trims text and ignores blanks', () => {
    let list = addObservation([], { positionId: 'br', activity: 'Mod 1', text: '  Strong rebuttal ', by: 'Lee' }, 5, 'o1')
    list = addObservation(list, { positionId: 'br', activity: 'Mod 1', text: '   ', by: 'Lee' })
    expect(list).toEqual([{ id: 'o1', positionId: 'br', activity: 'Mod 1', text: 'Strong rebuttal', by: 'Lee', at: 5, reviewed: false }])
  })

  it('tracks review and filters by position', () => {
    let list = addObservation([], { positionId: 'br', activity: 'A', text: 'x', by: 'Lee' }, 1, 'o1')
    list = addObservation(list, { positionId: 'jp', activity: 'A', text: 'y', by: 'Lee' }, 2, 'o2')
    list = markReviewed(list, 'o1')
    expect(unreviewed(list).map((o) => o.id)).toEqual(['o2'])
    expect(forPosition(list, 'br').map((o) => o.id)).toEqual(['o1'])
  })
})
