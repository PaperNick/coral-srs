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
const SMALLEST_FIRST: readonly IntervalUnit[] = ['minutes', 'hours', 'days', 'weeks']
const LARGEST_FIRST = [...SMALLEST_FIRST].reverse()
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

export function describeInterval(interval: Interval): string {
  const noun = interval.unit.slice(0, -1)
  return `${interval.amount} ${interval.amount === 1 ? noun : interval.unit}`
}

const MAX_AMOUNT = 999

/**
 * The interval a new step starts at: one more than the step before, in the same unit (20 days
 * becomes 21 days). At 999 it moves up a unit (999 minutes becomes 17 hours) to stay in range;
 * only 999 weeks stays at the ceiling.
 */
export function nextInterval({ amount, unit }: Interval): Interval {
  if (amount < MAX_AMOUNT) {
    return { amount: amount + 1, unit }
  }
  const larger = SMALLEST_FIRST[SMALLEST_FIRST.indexOf(unit) + 1]
  if (!larger) {
    return { amount: MAX_AMOUNT, unit }
  }
  const ms = intervalMs({ amount, unit })
  return { amount: Math.min(MAX_AMOUNT, Math.floor(ms / UNIT_MS[larger]) + 1), unit: larger }
}
