import { describe, expect, it } from 'vitest'
import { markUpNext, moveItem, nextToRelease, removeItem, setStatus, type AgendaBlock, type TimelineEvent } from './timeline'

const ev = (id: string, status: TimelineEvent['status'] = 'planned'): TimelineEvent => ({
  id,
  title: id,
  arc: 'Naval',
  details: '',
  status,
})

describe('timeline', () => {
  it('changes status, reorders and removes', () => {
    let list = [ev('a'), ev('b'), ev('c')]
    list = setStatus(list, 'b', 'released')
    expect(list[1].status).toBe('released')
    list = moveItem(list, 'c', -1)
    expect(list.map((e) => e.id)).toEqual(['a', 'c', 'b'])
    expect(moveItem(list, 'a', -1)).toBe(list)
    expect(removeItem(list, 'c').map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('suggests the first ready event, else the first planned', () => {
    expect(nextToRelease([ev('a', 'released'), ev('b'), ev('c', 'ready')])?.id).toBe('c')
    expect(nextToRelease([ev('a', 'skipped'), ev('b')])?.id).toBe('b')
    expect(nextToRelease([ev('a', 'released')])).toBeNull()
  })
})

describe('agenda', () => {
  it('keeps a single block up next', () => {
    let blocks: AgendaBlock[] = [
      { id: 'a', title: 'Opening speeches', status: 'done' },
      { id: 'b', title: 'Topic A debate', status: 'up_next' },
      { id: 'c', title: 'Topic B debate', status: 'upcoming' },
    ]
    blocks = markUpNext(blocks, 'c')
    expect(blocks.map((b) => b.status)).toEqual(['done', 'upcoming', 'up_next'])
  })
})
