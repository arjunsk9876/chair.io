import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  loadCommittee,
  openCommitteeChannel,
  saveCommittee,
  type CommitteeState,
} from '../lib/committeeState'
import { canOpenCommittee, useSession } from '../lib/sync/account'
import { connectCommittee, isSyncedCommittee } from '../lib/sync/engine'
import { diff } from '../lib/sync/items'

const STAFF_NAME_KEY = 'chairio:staff-name'

/** local: this device only. signed_out / no_access: a shared committee this person can't load. */
export type SyncState = 'local' | 'signed_out' | 'no_access' | 'connecting' | 'live' | 'offline'

/**
 * One committee's shared state. Always saved on the device and shared with other windows
 * on it; committees created in the database also sync with other staff's devices.
 */
export function useCommittee(committeeId: string) {
  const [state, setState] = useState<CommitteeState>(() => loadCommittee(committeeId))
  const [sync, setSync] = useState<SyncState>('local')
  const { session, ready } = useSession()
  const userId = session?.user.id
  // The latest state, read synchronously by update(). Changes are computed once, outside
  // React's updater functions, because those may run twice and must not have side effects.
  const current = useRef(state)
  const channel = useRef<ReturnType<typeof openCommitteeChannel> | null>(null)
  const remote = useRef<ReturnType<typeof connectCommittee> | null>(null)

  /** Stores a state that came from elsewhere (another window or the database). */
  const receive = useCallback((next: CommitteeState, share: boolean) => {
    current.current = next
    setState(next)
    if (share) channel.current?.publish(next)
    else saveCommittee(committeeId, next)
  }, [committeeId])

  useEffect(() => {
    const initial = loadCommittee(committeeId)
    current.current = initial
    setState(initial)
    const ch = openCommitteeChannel(committeeId, (incoming) => {
      if (incoming.updated_at < current.current.updated_at) return
      current.current = incoming
      setState(incoming)
    })
    channel.current = ch
    return () => ch.close()
  }, [committeeId])

  useEffect(() => {
    if (!isSyncedCommittee(committeeId)) {
      setSync('local')
      return
    }
    if (!ready) return
    if (!userId) {
      setSync('signed_out')
      return
    }
    let cancelled = false
    setSync('connecting')
    // Check access first: a non-member gets no rows back, which must not wipe the local copy.
    void canOpenCommittee(committeeId).then((ok) => {
      if (cancelled) return
      if (!ok) {
        setSync('no_access')
        return
      }
      remote.current = connectCommittee(committeeId, () => localStorage.getItem(STAFF_NAME_KEY) ?? '', {
        onLoad: (loaded) => receive({ ...loaded, updated_at: Date.now() }, true),
        onRow: (apply) => receive({ ...apply(current.current), updated_at: Date.now() }, true),
        onStatus: setSync,
      })
    })
    return () => {
      cancelled = true
      remote.current?.close()
      remote.current = null
    }
  }, [committeeId, receive, ready, userId])

  const update = useCallback((fn: (s: CommitteeState) => CommitteeState) => {
    const prev = current.current
    const next = { ...fn(prev), updated_at: Date.now() }
    current.current = next
    setState(next)
    channel.current?.publish(next)
    remote.current?.push(diff(prev, next, remote.current.versions))
  }, [])

  const nameOf = useMemo(() => {
    const map = new Map(state.positions.map((p) => [p.id, p.name]))
    return (id: string | null) => (id ? (map.get(id) ?? 'Unknown') : null)
  }, [state.positions])

  return { state, update, nameOf, sync }
}

export type Committee = ReturnType<typeof useCommittee>

/** One committee connection per window, opened by the committee layout. */
export const CommitteeContext = createContext<Committee | null>(null)

export function useCommitteeContext(): Committee {
  const c = useContext(CommitteeContext)
  if (!c) throw new Error('useCommitteeContext must be used inside a committee layout')
  return c
}
