import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  loadCommittee,
  openCommitteeChannel,
  type CommitteeState,
} from '../lib/committeeState'

export function useCommittee(committeeId: string) {
  const [state, setState] = useState<CommitteeState>(() => loadCommittee(committeeId))
  const channel = useRef<ReturnType<typeof openCommitteeChannel> | null>(null)

  useEffect(() => {
    setState(loadCommittee(committeeId))
    const ch = openCommitteeChannel(committeeId, (incoming) =>
      setState((cur) => (incoming.updated_at >= cur.updated_at ? incoming : cur)),
    )
    channel.current = ch
    return () => ch.close()
  }, [committeeId])

  const update = useCallback((fn: (s: CommitteeState) => CommitteeState) => {
    setState((cur) => {
      const next = { ...fn(cur), updated_at: Date.now() }
      channel.current?.publish(next)
      return next
    })
  }, [])

  const nameOf = useMemo(() => {
    const map = new Map(state.positions.map((p) => [p.id, p.name]))
    return (id: string | null) => (id ? (map.get(id) ?? 'Unknown') : null)
  }, [state.positions])

  return { state, update, nameOf }
}
