// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import * as clock from './clock'

const T0 = 1_000_000

describe('clock', () => {
  beforeEach(() => localStorage.clear())

  it('counts down from a saved end time', () => {
    const running = clock.start(clock.emptyClock('c1', 30_000), T0)
    expect(running.end_at).toBe(T0 + 30_000)
    expect(clock.remainingMs(running, T0 + 12_000)).toBe(18_000)
    expect(clock.remainingMs(running, T0 + 60_000)).toBe(0)
  })

  it('freezes remaining time on pause and resumes from it', () => {
    let c = clock.start(clock.emptyClock('c1', 30_000), T0)
    c = clock.pause(c, T0 + 10_000)
    expect(c.running).toBe(false)
    expect(clock.remainingMs(c, T0 + 99_000)).toBe(20_000)
    c = clock.start(c, T0 + 50_000)
    expect(clock.remainingMs(c, T0 + 55_000)).toBe(15_000)
  })

  it('ignores start while running and pause while paused', () => {
    const running = clock.start(clock.emptyClock('c1'), T0)
    expect(clock.start(running, T0 + 5_000)).toBe(running)
    const paused = clock.emptyClock('c1')
    expect(clock.pause(paused, T0)).toBe(paused)
  })

  it('setting the next speaker resets to a paused full clock', () => {
    const running = clock.start(clock.emptyClock('c1', 30_000), T0)
    const next = clock.setSpeaker(running, 'Brazil', 30_000, T0 + 20_000)
    expect(next).toMatchObject({ speaker_name: 'Brazil', running: false, remaining_ms: 30_000, end_at: null })
  })

  it('restores a running clock after the tab is closed', () => {
    const running = clock.start(clock.emptyClock('c1', 30_000), T0)
    clock.saveClock(running)
    const restored = clock.loadClock('c1')
    expect(restored).toEqual(running)
    expect(clock.remainingMs(restored!, T0 + 7_000)).toBe(23_000)
  })

  it('keeps committees separate', () => {
    clock.saveClock(clock.emptyClock('c1', 1_000))
    expect(clock.loadClock('c2')).toBeNull()
  })
})
