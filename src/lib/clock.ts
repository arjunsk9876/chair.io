// Offline-safe timer. State lives on the operator's device (localStorage) and is
// mirrored to the projector window via BroadcastChannel. Remaining time is always
// derived from a saved end time, so reopening a closed tab restores the countdown.

import type { ClockState } from './types'

const key = (committeeId: string) => `chairio:clock:${committeeId}`
const channelName = (committeeId: string) => `chairio:clock:${committeeId}`

export function emptyClock(committeeId: string, remainingMs = 30_000): ClockState {
  return {
    committee_id: committeeId,
    operator_id: null,
    speaker_name: null,
    end_at: null,
    remaining_ms: remainingMs,
    running: false,
    updated_at: Date.now(),
  }
}

export function remainingMs(c: ClockState, now = Date.now()): number {
  return c.running && c.end_at !== null ? Math.max(0, c.end_at - now) : c.remaining_ms
}

export function start(c: ClockState, now = Date.now()): ClockState {
  if (c.running) return c
  return { ...c, running: true, end_at: now + c.remaining_ms, updated_at: now }
}

export function pause(c: ClockState, now = Date.now()): ClockState {
  if (!c.running) return c
  return { ...c, running: false, end_at: null, remaining_ms: remainingMs(c, now), updated_at: now }
}

export function reset(c: ClockState, ms: number, now = Date.now()): ClockState {
  return { ...c, running: false, end_at: null, remaining_ms: ms, updated_at: now }
}

export function setSpeaker(c: ClockState, name: string | null, ms: number, now = Date.now()): ClockState {
  return { ...reset(c, ms, now), speaker_name: name }
}

export function loadClock(committeeId: string): ClockState | null {
  try {
    const raw = localStorage.getItem(key(committeeId))
    return raw ? (JSON.parse(raw) as ClockState) : null
  } catch {
    return null
  }
}

export function saveClock(c: ClockState) {
  localStorage.setItem(key(c.committee_id), JSON.stringify(c))
}

/** Same-device messaging between the tech controls and the projector window. */
export function openClockChannel(committeeId: string, onState: (c: ClockState) => void) {
  const ch = new BroadcastChannel(channelName(committeeId))
  ch.onmessage = (e: MessageEvent<ClockState>) => onState(e.data)
  // Fallback for windows that miss a message: storage events fire across tabs too.
  const onStorage = (e: StorageEvent) => {
    if (e.key === key(committeeId) && e.newValue) onState(JSON.parse(e.newValue) as ClockState)
  }
  window.addEventListener('storage', onStorage)
  return {
    publish(c: ClockState) {
      saveClock(c)
      ch.postMessage(c)
    },
    close() {
      ch.close()
      window.removeEventListener('storage', onStorage)
    },
  }
}
