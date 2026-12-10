export type IntervalUnit = 'minutes' | 'hours' | 'days' | 'weeks'

export interface Interval {
  amount: number
  unit: IntervalUnit
}

const MINUTE = 60 * 1000
const UNIT_MS: Record<IntervalUnit, number> = {
  minutes: MINUTE,
  hours: 60 * MINUTE,
  days: 24 * 60 * MINUTE,
  weeks: 7 * 24 * 60 * MINUTE,
}
const LARGEST_FIRST: readonly IntervalUnit[] = ['weeks', 'days', 'hours', 'minutes']
/** The suffix the API reads: "12h". */
const UNIT_CODE: Record<IntervalUnit, string> = { minutes: 'm', hours: 'h', days: 'd', weeks: 'w' }

export const intervalMs = ({ amount, unit }: Interval): number => amount * UNIT_MS[unit]

export const sameInterval = (a: Interval, b: Interval): boolean => intervalMs(a) === intervalMs(b)

/** The largest unit that holds `ms` exactly; an odd value falls back to whole minutes. */
export function toInterval(ms: number): Interval {
  const unit = LARGEST_FIRST.find(u => ms >= UNIT_MS[u] && ms % UNIT_MS[u] === 0) ?? 'minutes'
  return { amount: Math.max(1, Math.round(ms / UNIT_MS[unit])), unit }
}

export const intervalCode = ({ amount, unit }: Interval): string => `${amount}${UNIT_CODE[unit]}`

/** "1 hour", "12 hours". */
export function describeInterval(interval: Interval): string {
  const noun = interval.unit.slice(0, -1)
  return `${interval.amount} ${interval.amount === 1 ? noun : interval.unit}`
}

/** About twice the previous step, in the largest unit that fits (20 days becomes 6 weeks). */
export function suggestInterval(previousMs: number): Interval {
  const doubled = previousMs * 2
  const unit = LARGEST_FIRST.find(u => doubled >= UNIT_MS[u]) ?? 'minutes'
  return { amount: Math.max(1, Math.round(doubled / UNIT_MS[unit])), unit }
}
