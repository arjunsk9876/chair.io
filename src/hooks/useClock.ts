import { useCallback, useEffect, useRef, useState } from 'react'
import * as clock from '../lib/clock'
import type { ClockState } from '../lib/types'

/** Live clock for one committee. Controls publish; the projector only listens. */
export function useClock(committeeId: string) {
  const [state, setState] = useState<ClockState>(
    () => clock.loadClock(committeeId) ?? clock.emptyClock(committeeId),
  )
  // Changes are computed once from the latest state, outside React's updater functions,
  // which may run twice and must not publish.
  const current = useRef(state)
  const [now, setNow] = useState(() => Date.now())
  const channel = useRef<ReturnType<typeof clock.openClockChannel> | null>(null)

  useEffect(() => {
    const ch = clock.openClockChannel(committeeId, (incoming) => {
      if (incoming.updated_at < current.current.updated_at) return
      current.current = incoming
      setState(incoming)
    })
    channel.current = ch
    return () => ch.close()
  }, [committeeId])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [])

  const apply = useCallback((fn: (c: ClockState) => ClockState) => {
    const next = fn(current.current)
    current.current = next
    setState(next)
    channel.current?.publish(next)
  }, [])

  return { state, remaining: clock.remainingMs(state, now), apply }
}
