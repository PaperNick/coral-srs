import { formatClock } from './format'

/** How long a review or practice session may run, in minutes. 0 is no timer. */
export const SESSION_MINUTES = [0, 3, 5, 10, 15] as const
export type SessionMinutes = (typeof SESSION_MINUTES)[number]

export const isSessionMinutes = (value: unknown): value is SessionMinutes =>
  SESSION_MINUTES.some(minutes => minutes === value)

/** running = calm · low = the last 30 seconds (Coral) · paused · up = time's over */
export type TimerState = 'running' | 'low' | 'paused' | 'up'

/** The pill turns Coral at this point. */
export const LOW_MS = 30_000

/** The clock's accessible name, so the pill and the tally never disagree. */
export function timerLabel(state: TimerState, seconds: number): string {
  if (state === 'up') {
    return 'Time is up'
  }
  return `Time left ${formatClock(seconds)}${state === 'paused' ? ', paused' : ''}`
}

/** The clock after `elapsedMs` more time has passed. It stops at zero. */
export function stepClock(remainingMs: number, elapsedMs: number): number {
  return Math.max(0, remainingMs - Math.max(0, elapsedMs))
}

/** Whole seconds to show: a clock never says 0:00 while time is left. */
export function secondsLeft(remainingMs: number): number {
  return Math.ceil(remainingMs / 1000)
}

export function timerState(remainingMs: number, paused: boolean): TimerState {
  if (remainingMs <= 0) {
    return 'up'
  }
  if (paused) {
    return 'paused'
  }
  return remainingMs <= LOW_MS ? 'low' : 'running'
}
