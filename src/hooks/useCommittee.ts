import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  loadCommittee,
  openCommitteeChannel,
  type CommitteeState,
} from '../lib/committeeState'

export function useCommittee(committeeId: string) {
  const [state, setState] = useState<CommitteeState>(() => loadCommittee(committeeId))
  // The latest state, read synchronously by update(). Changes are computed once, outside
  // React's updater functions, because those may run twice and must not have side effects.
  const current = useRef(state)
  const channel = useRef<ReturnType<typeof openCommitteeChannel> | null>(null)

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

  const update = useCallback((fn: (s: CommitteeState) => CommitteeState) => {
    const next = { ...fn(current.current), updated_at: Date.now() }
    current.current = next
    setState(next)
    channel.current?.publish(next)
  }, [])

  const nameOf = useMemo(() => {
    const map = new Map(state.positions.map((p) => [p.id, p.name]))
    return (id: string | null) => (id ? (map.get(id) ?? 'Unknown') : null)
  }, [state.positions])

  return { state, update, nameOf }
}
