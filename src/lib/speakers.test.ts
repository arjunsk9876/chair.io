import { describe, expect, it } from 'vitest'
import {
  caucusAdd,
  caucusCallNext,
  caucusExtend,
  caucusMove,
  caucusRestore,
  caucusSkip,
  emptySpeakersList,
  freeSlots,
  gslAdd,
  gslCallNext,
  gslMove,
  gslMoveToTop,
  gslRemove,
  isComplete,
  newCaucus,
  type Caucus,
} from './speakers'

describe('general speakers list', () => {
  it('adds once, reorders, and calls speakers in order', () => {
    let l = emptySpeakersList()
    for (const id of ['jp', 'br', 'ke', 'jp']) l = gslAdd(l, id)
    expect(l.queue).toEqual(['jp', 'br', 'ke'])

    l = gslMoveToTop(l, 'ke')
    expect(l.queue).toEqual(['ke', 'jp', 'br'])
    l = gslMove(l, 'br', -1)
    expect(l.queue).toEqual(['ke', 'br', 'jp'])
    l = gslRemove(l, 'br')

    let r = gslCallNext(l)
    expect(r).toEqual({ list: { queue: ['jp'], current: 'ke' }, finished: null })
    r = gslCallNext(r.list)
    expect(r).toEqual({ list: { queue: [], current: 'jp' }, finished: 'ke' })
    r = gslCallNext(r.list)
    expect(r).toEqual({ list: { queue: [], current: null }, finished: 'jp' })
  })
})

describe('moderated caucus', () => {
  const fill = (c: Caucus, ids: string[]) => ids.reduce((acc, id) => caucusAdd(acc, id).caucus, c)

  it('opens 18 slots for 9 minutes at 30 seconds', () => {
    const c = newCaucus('m1', 'Mod 1', 540, 30)
    expect(c.slotCount).toBe(18)
    expect(freeSlots(c)).toBe(18)
  })

  it('lets each delegation speak once and refuses a full queue', () => {
    let c = newCaucus('m1', 'Mod', 60, 30) // 2 slots
    c = fill(c, ['jp', 'br'])
    expect(caucusAdd(c, 'jp').error).toBe('already_queued')
    expect(caucusAdd(c, 'ke').error).toBe('full')

    c = caucusCallNext(c).caucus // jp speaking
    c = caucusCallNext(c).caucus // jp spoken, br speaking
    expect(caucusAdd(c, 'jp').error).toBe('already_spoken')
  })

  it('walks Japan to Brazil, marking Japan spoken', () => {
    let c = fill(newCaucus('m1', 'Mod', 540, 30), ['jp', 'br'])
    let r = caucusCallNext(c)
    expect(r).toMatchObject({ finished: null, next: 'jp' })
    r = caucusCallNext(r.caucus)
    expect(r).toMatchObject({ finished: 'jp', next: 'br' })
    c = r.caucus
    expect(c.entries.map((e) => e.status)).toEqual(['spoken', 'speaking'])
  })

  it('skipping frees a slot and the delegation can rejoin', () => {
    let c = fill(newCaucus('m1', 'Mod', 60, 30), ['jp', 'br'])
    c = caucusSkip(c, 'jp')
    expect(freeSlots(c)).toBe(1)
    const r = caucusAdd(c, 'jp')
    expect(r.error).toBeUndefined()
    expect(r.caucus.entries.map((e) => e.positionId)).toEqual(['br', 'jp'])
  })

  it('restores an entry marked spoken by mistake', () => {
    let c = fill(newCaucus('m1', 'Mod', 540, 30), ['jp', 'br'])
    c = caucusCallNext(caucusCallNext(c).caucus).caucus
    c = caucusRestore(c, 'jp')
    expect(c.entries[0].status).toBe('waiting')
  })

  it('reorders only waiting entries', () => {
    let c = fill(newCaucus('m1', 'Mod', 540, 30), ['jp', 'br', 'ke'])
    c = caucusCallNext(c).caucus // jp speaking
    c = caucusMove(c, 'ke', -1)
    expect(c.entries.map((e) => e.positionId)).toEqual(['jp', 'ke', 'br'])
    c = caucusMove(c, 'ke', -1) // cannot jump the current speaker
    expect(c.entries.map((e) => e.positionId)).toEqual(['jp', 'ke', 'br'])
  })

  it('completes after the last slot and extends in place', () => {
    let c = fill(newCaucus('m1', 'Mod', 60, 30), ['jp', 'br'])
    for (let i = 0; i < 3; i++) c = caucusCallNext(c).caucus
    expect(isComplete(c)).toBe(true)
    c = caucusExtend(c, 60)
    expect(c.slotCount).toBe(4)
    expect(c.id).toBe('m1')
    expect(isComplete(c)).toBe(false)
  })
})
