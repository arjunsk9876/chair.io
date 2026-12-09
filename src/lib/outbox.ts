// Local-first saving: every change is written to the device first, then sent to the
// database. Unsent changes survive a closed tab or dropped connection and replay in order.

import { supabase } from './supabase'

export interface Change {
  id: string
  /** Database function to call, e.g. apply_changes. */
  fn: string
  args: Record<string, unknown>
  queued_at: number
}

export interface Rejection {
  change: Change
  message: string
}

const KEY = 'chairio:outbox'
type Listener = (pending: number) => void
const listeners = new Set<Listener>()
const rejectionListeners = new Set<(r: Rejection) => void>()
let flushing = false

function read(): Change[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Change[]
    // Drop entries from older app versions that used a different shape.
    return list.filter((c) => typeof c.fn === 'string')
  } catch {
    return []
  }
}

function write(queue: Change[]) {
  localStorage.setItem(KEY, JSON.stringify(queue))
  listeners.forEach((l) => l(queue.length))
}

/** Queued calls to one database function, oldest first. */
export const queued = (fn: string) => read().filter((c) => c.fn === fn)

export function pendingCount() {
  return read().length
}

export function onPendingChange(l: Listener) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Changes the database refused (no permission, invalid data). They will not be retried. */
export function onRejected(l: (r: Rejection) => void) {
  rejectionListeners.add(l)
  return () => rejectionListeners.delete(l)
}

export function enqueue(fn: string, args: Record<string, unknown>) {
  write([...read(), { id: crypto.randomUUID(), fn, args, queued_at: Date.now() }])
  void flush()
}

/**
 * Errors from Postgres with these code classes will fail again on retry: permission (42),
 * raised exceptions (P0), bad data (22) and constraints (23). Anything else, including
 * network failures, is retried later.
 */
export function isPermanent(code: string | undefined): boolean {
  return !!code && /^(42|P0|22|23)/.test(code)
}

async function drain() {
  if (!supabase) return
  for (;;) {
    const [next] = read()
    if (!next) break
    const { error } = await supabase.rpc(next.fn, next.args)
    if (error && !isPermanent(error.code)) break
    write(read().filter((c) => c.id !== next.id))
    if (error) rejectionListeners.forEach((l) => l({ change: next, message: error.message }))
  }
}

/** Sends queued changes in order. One window at a time, so nothing is sent twice. */
export async function flush() {
  if (flushing || !supabase || !navigator.onLine) return
  flushing = true
  try {
    if (navigator.locks) await navigator.locks.request('chairio-outbox', drain)
    else await drain()
  } finally {
    flushing = false
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush())
  // Retry periodically in case a send failed while the browser still reported online.
  window.setInterval(() => void flush(), 15_000)
}
