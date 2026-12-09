import { describe, expect, it } from 'vitest'
import { appendFeed, canSee, makeEntry, unread, visibleFeed, type Actor } from './feed'

const tech: Actor = { name: 'Tao', role: 'tech', source: 'w-tech' }
const chair: Actor = { name: 'Ana', role: 'chair', source: 'w-chair' }
const backroom: Actor = { name: 'Sam', role: 'backroom', source: 'w-back' }

describe('feed', () => {
  const tally = makeEntry(tech, 'floor', 'Recorded vote: passes 30–20', { now: 10, id: 'a' })
  const note = makeEntry(backroom, 'pipeline', 'Brazil directive accepted', { now: 20, id: 'b', restricted: true })
  const announce = makeEntry(chair, 'announcement', 'Lunch at 12:30', { now: 30, id: 'c' })
  const feed = [tally, note, announce]

  it('records actor, role and time', () => {
    expect(tally).toMatchObject({ by: 'Tao', role: 'tech', source: 'w-tech', kind: 'floor', at: 10, restricted: false })
  })

  it('keeps the newest entries within the limit', () => {
    let f = appendFeed([], tally, 2)
    f = appendFeed(f, note, 2)
    f = appendFeed(f, announce, 2)
    expect(f.map((e) => e.id)).toEqual(['b', 'c'])
  })

  it('hides backroom entries from roles without access', () => {
    expect(canSee(note, 'tech')).toBe(false)
    expect(canSee(note, 'helper')).toBe(false)
    expect(canSee(note, 'chair')).toBe(true)
    expect(canSee(note, 'backroom')).toBe(true)
    expect(visibleFeed(feed, 'tech').map((e) => e.id)).toEqual(['a', 'c'])
  })

  it('filters by kind', () => {
    expect(visibleFeed(feed, 'chair', ['announcement']).map((e) => e.id)).toEqual(['c'])
  })

  it('counts unread entries from other windows only', () => {
    expect(unread(feed, chair, 0).map((e) => e.id)).toEqual(['a', 'b'])
    expect(unread(feed, tech, 0).map((e) => e.id)).toEqual(['c'])
    expect(unread(feed, chair, 15).map((e) => e.id)).toEqual(['b'])
  })
})
