import { formatClock, spelledCount } from './format'

/** How long a review or practice session may run, in minutes. 0 is no timer. */
export type SessionMinutes = number

export type SessionUnit = 'minutes' | 'hours'

/** The session timer as Settings keeps it. Off keeps the length, so turning it on again restores it. */
export interface SessionSetting {
  on: boolean
  amount: number
  unit: SessionUnit
}

export const DEFAULT_SESSION: SessionSetting = { on: false, amount: 5, unit: 'minutes' }

/** One tap on the stepper: minutes in fives, hours one at a time. */
export const SESSION_STEP: Record<SessionUnit, number> = { minutes: 5, hours: 1 }

/** The stepper's range, in either unit, so changing the unit never has to change the number. */
export const SESSION_AMOUNT = { min: 1, max: 999 }

const UNIT_MINUTES: Record<SessionUnit, number> = { minutes: 1, hours: 60 }

export const isSessionSetting = (value: unknown): value is SessionSetting => {
  const setting = value as Partial<SessionSetting> | null
  return (
    typeof setting?.on === 'boolean' &&
    Number.isInteger(setting.amount) &&
    (setting.amount as number) >= SESSION_AMOUNT.min &&
    (setting.amount as number) <= SESSION_AMOUNT.max &&
    (setting.unit === 'minutes' || setting.unit === 'hours')
  )
}

/** The length the sessions use: 0 when the timer is off. */
export const sessionMinutesOf = ({ on, amount, unit }: SessionSetting): SessionMinutes =>
  on ? amount * UNIT_MINUTES[unit] : 0

const unitCount = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`

/** The length as hours and minutes: 80 is [1 hour, 20 minutes], 120 is [2 hours]. */
function sessionParts(minutes: SessionMinutes): { count: number; noun: string }[] {
  const parts = [
    { count: Math.floor(minutes / 60), noun: 'hour' },
    { count: minutes % 60, noun: 'minute' },
  ]
  return parts.filter(part => part.count > 0)
}

/** The same reading as the clock: "25 min", "1h 20m", "2h". */
export function formatSession(minutes: SessionMinutes): string {
  return minutes < 60 ? `${minutes} min` : formatClock(minutes * 60)
}

/** "5 minutes", "2 hours", "1 hour 20 minutes": for a sentence. */
export function describeSession(minutes: SessionMinutes): string {
  return sessionParts(minutes)
    .map(({ count, noun }) => unitCount(count, noun))
    .join(' ')
}

/** "Five minutes", "Two hours": starts a sentence. A mixed length keeps its digits. */
export function spelledSession(minutes: SessionMinutes): string {
  const parts = sessionParts(minutes)
  if (parts.length !== 1) {
    return describeSession(minutes)
  }
  const { count, noun } = parts[0]
  return unitCount(count, noun).replace(/^\d+/, spelledCount(count))
}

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
