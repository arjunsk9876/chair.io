import { describe, expect, it } from 'vitest'
import { emptyCommitteeState, type CommitteeState } from '../committeeState'
import { addMotion, moveMotion } from '../motions'
import { addItem } from '../pipeline'
import { addPositions } from '../roster'
import { applyRow, diff, flatten, fromRows, rowKey, STORED_FIELDS, type ItemRow } from './items'

let n = 0
const id = () => `id${++n}`

function busyState(): CommitteeState {
  const s = emptyCommitteeState()
  const positions = addPositions([], [{ name: 'Brazil', delegate: 'Ana' }, { name: 'Japan' }], id).positions
  let motions = addMotion([], { proposerId: null, kind: 'moderated', label: 'A', durationSec: 300, speakerSec: 30 }, 'mA')
  motions = addMotion(motions, { proposerId: null, kind: 'moderated', label: 'B', durationSec: 600, speakerSec: 30 }, 'mB')
  return {
    ...s,
    kind: 'crisis',
    positions,
    attendance: { [positions[0].id]: 'present_and_voting' },
    motions,
    pipeline: addItem([], { type: 'Directive', fromId: positions[0].id, title: 'Port', text: '', priority: 'urgent' }, 'Sam', 5, 'p1'),
    feed: [
      { id: 'f1', at: 1, by: 'Sam', role: 'tech', source: 'w', kind: 'floor', text: 'one', restricted: false },
      { id: 'f2', at: 2, by: 'Sam', role: 'tech', source: 'w', kind: 'floor', text: 'two', restricted: false },
    ],
    gsl: { queue: [positions[1].id], current: positions[0].id },
    scores: { [`${positions[0].id}::General debate`]: { score: 0, note: 'Opened well' } },
    timeline: [{ id: 't1', title: 'Coup', arc: 'Political', details: '', status: 'planned' }],
    agenda: [{ id: 'a1', title: 'Topic A', status: 'up_next' }],
    resolutions: [{ id: 'r1', title: 'DR 1.1', url: 'https://x.test', status: 'drafting' }],
    docUrl: 'https://docs.google.com/document/d/x',
    speeches: { [positions[0].id]: 2 },
    pois: { [positions[1].id]: 1 },
    delegateNotes: { [positions[0].id]: 'Private' },
    awards: { text: 'Best delegate: Japan', by: 'Ana', at: 9 },
    updated_at: 123,
  }
}

const rows = (s: CommitteeState): ItemRow[] => [...flatten(s).values()]

describe('sync items', () => {
  it('stores every state field', () => {
    const fields = Object.keys(emptyCommitteeState()).filter((f) => f !== 'updated_at').sort()
    expect([...STORED_FIELDS].sort()).toEqual(fields)
  })

  it('round-trips a full committee through rows', () => {
    const s = busyState()
    expect(fromRows(rows(s))).toEqual({ ...s, updated_at: 0 })
  })

  it('round-trips regardless of row order', () => {
    const s = busyState()
    expect(fromRows(rows(s).reverse())).toEqual({ ...s, updated_at: 0 })
  })

  it('diff sends only what changed', () => {
    const a = busyState()
    const b = { ...a, pois: { ...a.pois, x: 3 }, docUrl: 'https://docs.google.com/document/d/y' }
    expect(diff(a, b)).toEqual([
      { collection: 'pois', item_id: 'x', data: { v: 3 }, deleted: false },
      { collection: 'meta', item_id: 'docUrl', data: { v: 'https://docs.google.com/document/d/y' }, deleted: false },
    ])
    expect(diff(a, a)).toEqual([])
  })

  it('sends deletions and applies them', () => {
    const a = busyState()
    const b = { ...a, resolutions: [] }
    const changes = diff(a, b)
    expect(changes).toEqual([{ collection: 'resolutions', item_id: 'r1', data: null, deleted: true }])
    expect(applyRow(a, { ...changes[0] }).resolutions).toEqual([])
  })

  it('adds a base version to versioned collections only', () => {
    const a = busyState()
    const key = Object.keys(a.scores)[0]
    const b = { ...a, scores: { [key]: { score: 7, note: 'Opened well' } }, pois: {} }
    const versions = new Map([[rowKey('scores', key), 4]])
    const changes = diff(a, b, versions)
    expect(changes.find((c) => c.collection === 'scores')).toMatchObject({ base_version: 4 })
    expect(changes.find((c) => c.collection === 'pois')).not.toHaveProperty('base_version')
  })

  it('merges edits made elsewhere to different items', () => {
    const base = busyState()
    // Laptop A records an observation; laptop B moves a crisis note. Both arrive.
    const fromA = diff(base, { ...base, pois: { ...base.pois, a: 1 } })
    const fromB = diff(base, { ...base, pipeline: base.pipeline.map((p) => ({ ...p, stage: 'in_backroom' })) })
    const merged = [...fromA, ...fromB].reduce(applyRow, base)
    expect(merged.pois.a).toBe(1)
    expect(merged.pipeline[0].stage).toBe('in_backroom')
  })

  it('applies a reorder from another laptop', () => {
    const a = busyState()
    const b = { ...a, motions: moveMotion(a.motions, 'mA', -1) }
    const merged = diff(a, b).reduce(applyRow, a)
    expect(merged.motions.map((m) => m.id)).toEqual(b.motions.map((m) => m.id))
  })

  it('keeps the feed in time order when entries arrive late', () => {
    const a = busyState()
    const late = { id: 'f0', at: 0, by: 'Lee', role: 'chair' as const, source: 'w2', kind: 'floor' as const, text: 'zero', restricted: false }
    const s = applyRow(a, { collection: 'feed', item_id: 'f0', data: late, deleted: false })
    expect(s.feed.map((e) => e.id)).toEqual(['f0', 'f1', 'f2'])
  })

  it('ignores unknown collections', () => {
    const a = busyState()
    expect(applyRow(a, { collection: 'mystery', item_id: 'x', data: {}, deleted: false })).toBe(a)
  })
})
