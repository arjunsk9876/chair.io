// Committee state <-> per-item rows in the committee_items table.
// Each roster position, motion, note, score, ... is its own row, so two people editing
// different things never overwrite each other.

import { emptyCommitteeState, type CommitteeState } from '../committeeState'

export interface ItemRow {
  collection: string
  item_id: string
  data: unknown
  deleted: boolean
  version?: number
}

export interface ItemChange {
  collection: string
  item_id: string
  data: unknown
  deleted: boolean
  base_version?: number
}

type Field = Exclude<keyof CommitteeState, 'updated_at'>

/** How each field is stored. */
// Lists that keep their order store an index (_i). Feed entries sort by time and are
// trimmed, and conflicts are removed when resolved, so neither stores an index.
const LISTS_ORDERED = ['positions', 'motions', 'pipeline', 'observations', 'timeline', 'agenda', 'resolutions'] as const
const LISTS = ['feed', 'conflicts'] as const
const MAPS = ['attendance', 'speeches', 'pois', 'delegateNotes', 'scores'] as const
const META = ['kind', 'gsl', 'caucus', 'docUrl', 'slidesUrl', 'columns'] as const
// Awards are chairs-only, so they live in their own collection.
const AWARDS = 'awards'

type ListField = (typeof LISTS_ORDERED)[number] | (typeof LISTS)[number]

/** Collections whose concurrent edits are detected instead of last-writer-wins. */
export const VERSIONED = new Set(['scores'])

const k = (collection: string, id: string) => `${collection}\u0000${id}`

export function flatten(state: CommitteeState): Map<string, ItemRow> {
  const out = new Map<string, ItemRow>()
  const put = (collection: string, item_id: string, data: unknown) =>
    out.set(k(collection, item_id), { collection, item_id, data, deleted: false })

  for (const f of LISTS_ORDERED) {
    ;(state[f] as { id: string }[]).forEach((item, i) => put(f, item.id, { ...item, _i: i }))
  }
  for (const f of LISTS) {
    for (const item of state[f] as { id: string }[]) put(f, item.id, item)
  }
  for (const f of MAPS) {
    for (const [id, v] of Object.entries(state[f] as Record<string, unknown>)) put(f, id, { v })
  }
  for (const f of META) put('meta', f, { v: state[f] })
  if (state.awards) put(AWARDS, '_', state.awards)
  return out
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Items that differ between two states, as changes to send. */
export function diff(prev: CommitteeState, next: CommitteeState, versions?: Map<string, number>): ItemChange[] {
  const a = flatten(prev)
  const b = flatten(next)
  const changes: ItemChange[] = []
  const withVersion = (c: ItemChange): ItemChange => {
    const v = versions?.get(k(c.collection, c.item_id))
    return VERSIONED.has(c.collection) && v !== undefined ? { ...c, base_version: v } : c
  }
  for (const [key, row] of b) {
    const old = a.get(key)
    if (!old || !same(old.data, row.data)) changes.push(withVersion({ ...row, deleted: false }))
  }
  for (const [key, row] of a) {
    if (!b.has(key)) changes.push(withVersion({ collection: row.collection, item_id: row.item_id, data: null, deleted: true }))
  }
  return changes
}

function stripIndex<T>(data: T): T {
  if (data && typeof data === 'object' && '_i' in data) {
    const { _i: _ignored, ...rest } = data as Record<string, unknown>
    void _ignored
    return rest as T
  }
  return data
}

/** Applies one stored row to the state. Unknown collections are ignored. */
export function applyRow(state: CommitteeState, row: ItemRow): CommitteeState {
  const { collection: c, item_id: id } = row

  if ((LISTS_ORDERED as readonly string[]).includes(c) || (LISTS as readonly string[]).includes(c)) {
    const f = c as ListField
    const list = (state[f] as unknown as { id: string; _i?: number }[]).filter((x) => x.id !== id)
    if (row.deleted) return { ...state, [f]: list }
    const item = row.data as { id: string; _i?: number }
    if ((LISTS_ORDERED as readonly string[]).includes(c)) {
      // Ordered lists keep _i in memory only while merging; sort by it, then strip.
      const merged = [...list.map((x, i) => ({ ...x, _i: x._i ?? i })), item]
      merged.sort((x, y) => (x._i ?? 0) - (y._i ?? 0))
      return { ...state, [f]: merged.map((x) => stripIndex(x)) }
    }
    const existing = (state[f] as { id: string }[]).findIndex((x) => x.id === id)
    let next: unknown[]
    if (existing === -1) next = [...list, item]
    else {
      next = [...(state[f] as unknown[])]
      next[existing] = item
    }
    if (c === 'feed') (next as { at: number }[]).sort((x, y) => x.at - y.at)
    return { ...state, [f]: next }
  }

  if ((MAPS as readonly string[]).includes(c)) {
    const f = c as (typeof MAPS)[number]
    const map = { ...(state[f] as Record<string, unknown>) }
    if (row.deleted) delete map[id]
    else map[id] = (row.data as { v: unknown }).v
    return { ...state, [f]: map }
  }

  if (c === 'meta' && (META as readonly string[]).includes(id)) {
    const f = id as (typeof META)[number]
    return { ...state, [f]: row.deleted ? emptyCommitteeState()[f] : (row.data as { v: unknown }).v }
  }

  if (c === AWARDS) return { ...state, awards: row.deleted ? null : (row.data as CommitteeState['awards']) }

  return state
}

/** Builds committee state from stored rows (initial load). */
export function fromRows(rows: ItemRow[], base: CommitteeState = emptyCommitteeState()): CommitteeState {
  // Ordered lists are rebuilt from _i; apply rows in index order for stable results.
  const sorted = [...rows].sort((a, b) => {
    const ai = (a.data as { _i?: number } | null)?._i ?? 0
    const bi = (b.data as { _i?: number } | null)?._i ?? 0
    return ai - bi
  })
  return sorted.filter((r) => !r.deleted).reduce(applyRow, base)
}

export const rowKey = k

// Exported for tests: every field must have a storage rule.
export const STORED_FIELDS: Field[] = [...LISTS_ORDERED, ...LISTS, ...MAPS, ...META, 'awards']
