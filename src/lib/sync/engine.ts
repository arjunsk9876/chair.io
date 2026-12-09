// Connects one committee to the database: initial load, live updates from other staff,
// and batched saves through the outbox.

import type { RealtimeChannel } from '@supabase/supabase-js'
import type { CommitteeState } from '../committeeState'
import { enqueue, queued } from '../outbox'
import { supabase } from '../supabase'
import { applyRow, fromRows, rowKey, VERSIONED, type ItemChange, type ItemRow } from './items'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Committees created in the database have uuid ids; local-only ones have readable slugs. */
export const isSyncedCommittee = (id: string) => !!supabase && UUID.test(id)

interface Handlers {
  /** Replace local state with the database's copy (initial load and after reconnecting). */
  onLoad: (state: CommitteeState) => void
  /** Apply one change made by someone else. */
  onRow: (apply: (s: CommitteeState) => CommitteeState) => void
  onStatus?: (status: 'connecting' | 'live' | 'offline') => void
}

/** Merges queued changes to the same item, keeping the first base version. */
export function coalesce(changes: ItemChange[]): ItemChange[] {
  const byKey = new Map<string, ItemChange>()
  for (const c of changes) {
    const key = rowKey(c.collection, c.item_id)
    const prev = byKey.get(key)
    byKey.delete(key)
    byKey.set(key, prev?.base_version !== undefined ? { ...c, base_version: prev.base_version } : c)
  }
  return [...byKey.values()]
}

export function connectCommittee(committeeId: string, staffName: () => string, handlers: Handlers) {
  const client = supabase
  if (!client) throw new Error('Supabase is not configured')
  /** Last version seen per item, for conflict detection. */
  const versions = new Map<string, number>()
  let pending: ItemChange[] = []
  let timer: number | undefined
  let channel: RealtimeChannel | null = null
  let closed = false
  /** When this device last changed each item. Echoes of older edits must not undo newer typing. */
  const localAt = new Map<string, number>()
  const RECENT_MS = 3000

  const remember = (r: ItemRow) => {
    if (r.version !== undefined) versions.set(rowKey(r.collection, r.item_id), r.version)
  }

  async function load() {
    const { data, error } = await client!
      .from('committee_items')
      .select('collection,item_id,data,deleted,version')
      .eq('committee_id', committeeId)
    if (error || closed) return
    const rows = data as ItemRow[]
    rows.forEach(remember)
    // Changes made here but not yet confirmed stay applied on top of the database's copy.
    const unsent = [
      ...queued('apply_changes').filter((c) => c.args.p_committee === committeeId).flatMap((c) => c.args.p_changes as ItemChange[]),
      ...pending,
    ]
    handlers.onLoad(unsent.reduce(applyRow, fromRows(rows)))
  }

  handlers.onStatus?.('connecting')
  channel = client
    // Unique per connection: several views of one committee can be open in a window.
    .channel(`committee:${committeeId}:${crypto.randomUUID()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'committee_items', filter: `committee_id=eq.${committeeId}` },
      (payload) => {
        const row = payload.new as ItemRow
        if (!row?.collection) return
        remember(row)
        const t = localAt.get(rowKey(row.collection, row.item_id))
        if (t !== undefined && Date.now() - t < RECENT_MS) return
        handlers.onRow((s) => applyRow(s, row))
      },
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        // Reload the latest state before trusting live updates, including after a reconnect.
        void load().then(() => handlers.onStatus?.('live'))
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        handlers.onStatus?.('offline')
      }
    })

  function sendNow() {
    window.clearTimeout(timer)
    timer = undefined
    if (!pending.length) return
    const changes = coalesce(pending)
    pending = []
    // If this batch applies, each versioned item moves one version on. Expect that now, so
    // the next batch of typing is not mistaken for a conflict with our own last edit.
    for (const c of changes) {
      if (VERSIONED.has(c.collection)) versions.set(rowKey(c.collection, c.item_id), (c.base_version ?? 0) + 1)
    }
    enqueue('apply_changes', { p_committee: committeeId, p_changes: changes, p_name: staffName() })
  }

  return {
    versions,
    /** Queues changes; typing is batched so a note is not one request per keystroke. */
    push(changes: ItemChange[]) {
      if (!changes.length) return
      const now = Date.now()
      changes.forEach((c) => localAt.set(rowKey(c.collection, c.item_id), now))
      pending.push(...changes)
      window.clearTimeout(timer)
      timer = window.setTimeout(sendNow, 400)
    },
    flush: sendNow,
    close() {
      sendNow()
      closed = true
      if (channel) void client.removeChannel(channel)
    },
  }
}
