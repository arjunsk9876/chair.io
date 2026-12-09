import { useCallback, useEffect, useRef, useState } from 'react'
import * as clock from '../lib/clock'
import type { ClockState } from '../lib/types'

/** Live clock for one committee. Controls publish; the projector only listens. */
export function useClock(committeeId: string) {
  const [state, setState] = useState<ClockState>(
    () => clock.loadClock(committeeId) ?? clock.emptyClock(committeeId),
  )
  const [now, setNow] = useState(() => Date.now())
  const channel = useRef<ReturnType<typeof clock.openClockChannel> | null>(null)

  useEffect(() => {
    const ch = clock.openClockChannel(committeeId, (incoming) =>
      setState((cur) => (incoming.updated_at >= cur.updated_at ? incoming : cur)),
    )
    channel.current = ch
    return () => ch.close()
  }, [committeeId])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [])

  const apply = useCallback((fn: (c: ClockState) => ClockState) => {
    setState((cur) => {
      const next = fn(cur)
      channel.current?.publish(next)
      return next
    })
  }, [])

  return { state, remaining: clock.remainingMs(state, now), apply }
}
