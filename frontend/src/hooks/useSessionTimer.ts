import { useCallback, useEffect, useState } from 'react'
import { secondsLeft, stepClock, timerState } from '../timer'
import type { SessionMinutes, TimerState } from '../timer'

/**
 * The session clock. `on` is false when no timer is set; `up` means time is over,
 * though the person still finishes the current card.
 */
export interface SessionTimer {
  on: boolean
  seconds: number
  state: TimerState
  paused: boolean
  up: boolean
  toggle: () => void
  resume: () => void
}

/** How often the clock is read. It counts real elapsed time, so a late tick never loses time. */
const TICK_MS = 250

/**
 * A countdown for one session. It runs only while `running` is true (the session is on screen,
 * not loading or over), stops when the person pauses, and pauses by itself when the tab is
 * hidden, so time away never counts and a pause can't be used to look things up (the screen
 * hides the card while it is paused). The length is read once, so changing the setting
 * mid-session only affects the next session.
 */
export function useSessionTimer(minutes: SessionMinutes, running: boolean): SessionTimer {
  const [length] = useState(minutes)
  const on = length > 0
  const [remainingMs, setRemainingMs] = useState(length * 60_000)
  const [paused, setPaused] = useState(false)

  const ticking = on && running && !paused && remainingMs > 0
  useEffect(() => {
    if (!ticking) {
      return
    }
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const elapsed = now - last
      last = now
      setRemainingMs(remaining => stepClock(remaining, elapsed))
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [ticking])

  useEffect(() => {
    if (!on) {
      return
    }
    const onVisibility = () => {
      if (document.hidden) {
        setPaused(true)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [on])

  const toggle = useCallback(() => setPaused(value => !value), [])
  const resume = useCallback(() => setPaused(false), [])

  return {
    on,
    seconds: secondsLeft(remainingMs),
    state: timerState(remainingMs, paused),
    paused: paused && remainingMs > 0,
    up: on && remainingMs <= 0,
    toggle,
    resume,
  }
}
