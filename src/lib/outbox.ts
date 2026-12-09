// Local-first saving: every change is written to the device first, then sent to the
// database. Unsent changes survive a closed tab or dropped connection and replay in order.

import { supabase } from './supabase'

export interface Change {
  id: string
  table: string
  op: 'upsert' | 'delete'
  row: Record<string, unknown>
  queued_at: number
}

export type SyncStatus = 'device_only' | 'confirmed'

const KEY = 'chairio:outbox'
type Listener = (pending: number) => void
const listeners = new Set<Listener>()
let flushing = false

function read(): Change[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Change[]
  } catch {
    return []
  }
}

function write(queue: Change[]) {
  localStorage.setItem(KEY, JSON.stringify(queue))
  listeners.forEach((l) => l(queue.length))
}

export function pendingCount() {
  return read().length
}

export function onPendingChange(l: Listener) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function enqueue(change: Omit<Change, 'id' | 'queued_at'>) {
  write([...read(), { ...change, id: crypto.randomUUID(), queued_at: Date.now() }])
  void flush()
}

/** Sends queued changes in order. Stops at the first failure and keeps the rest. */
export async function flush() {
  if (flushing || !supabase || !navigator.onLine) return
  flushing = true
  try {
    for (;;) {
      const [next] = read()
      if (!next) break
      const q = supabase.from(next.table)
      const { error } =
        next.op === 'upsert'
          ? await q.upsert(next.row)
          : await q.delete().match(next.row)
      if (error) break
      write(read().filter((c) => c.id !== next.id))
    }
  } finally {
    flushing = false
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush())
}
