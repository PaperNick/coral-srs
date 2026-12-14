import { describe, expect, it } from 'vitest'
import {
  describeInterval,
  intervalCode,
  intervalMs,
  sameInterval,
  nextInterval,
  toInterval,
} from './interval'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const WEEK = 7 * DAY

describe('toInterval', () => {
  it('uses the largest unit that holds the value exactly', () => {
    expect(toInterval(HOUR)).toEqual({ amount: 1, unit: 'hours' })
    expect(toInterval(4 * HOUR)).toEqual({ amount: 4, unit: 'hours' })
    expect(toInterval(DAY)).toEqual({ amount: 1, unit: 'days' })
    expect(toInterval(20 * DAY)).toEqual({ amount: 20, unit: 'days' })
    expect(toInterval(2 * WEEK)).toEqual({ amount: 2, unit: 'weeks' })
    expect(toInterval(10 * 60 * 1000)).toEqual({ amount: 10, unit: 'minutes' })
  })

  it('keeps hours when a day count would not be whole', () => {
    expect(toInterval(36 * HOUR)).toEqual({ amount: 36, unit: 'hours' })
  })

  it('falls back to whole minutes for an odd value, never below 1', () => {
    expect(toInterval(90 * 1000)).toEqual({ amount: 2, unit: 'minutes' })
    expect(toInterval(1000)).toEqual({ amount: 1, unit: 'minutes' })
  })
})

describe('intervalMs and intervalCode', () => {
  it('round-trips through milliseconds', () => {
    for (const ms of [10 * 60 * 1000, HOUR, 8 * HOUR, 5 * DAY, 3 * WEEK]) {
      expect(intervalMs(toInterval(ms))).toBe(ms)
    }
  })

  it('writes the shorthand the API reads', () => {
    expect(intervalCode({ amount: 12, unit: 'hours' })).toBe('12h')
    expect(intervalCode({ amount: 6, unit: 'weeks' })).toBe('6w')
    expect(intervalCode({ amount: 90, unit: 'minutes' })).toBe('90m')
    expect(intervalCode({ amount: 2, unit: 'days' })).toBe('2d')
  })

  it('compares by duration, not by unit', () => {
    expect(sameInterval({ amount: 24, unit: 'hours' }, { amount: 1, unit: 'days' })).toBe(true)
    expect(sameInterval({ amount: 23, unit: 'hours' }, { amount: 1, unit: 'days' })).toBe(false)
  })
})

describe('describeInterval', () => {
  it('says one thing in the singular and many in the plural', () => {
    expect(describeInterval({ amount: 1, unit: 'hours' })).toBe('1 hour')
    expect(describeInterval({ amount: 12, unit: 'hours' })).toBe('12 hours')
    expect(describeInterval({ amount: 1, unit: 'days' })).toBe('1 day')
    expect(describeInterval({ amount: 6, unit: 'weeks' })).toBe('6 weeks')
    expect(describeInterval({ amount: 1, unit: 'minutes' })).toBe('1 minute')
  })
})

describe('nextInterval', () => {
  it('is the step before plus one, in the same unit', () => {
    expect(nextInterval({ amount: 20, unit: 'days' })).toEqual({ amount: 21, unit: 'days' })
    expect(nextInterval({ amount: 1, unit: 'hours' })).toEqual({ amount: 2, unit: 'hours' })
    expect(nextInterval({ amount: 8, unit: 'hours' })).toEqual({ amount: 9, unit: 'hours' })
    expect(nextInterval({ amount: 1, unit: 'weeks' })).toEqual({ amount: 2, unit: 'weeks' })
    expect(nextInterval({ amount: 10, unit: 'minutes' })).toEqual({ amount: 11, unit: 'minutes' })
  })

  it('moves up a unit at 999 so the amount stays in range', () => {
    expect(nextInterval({ amount: 999, unit: 'minutes' })).toEqual({ amount: 17, unit: 'hours' })
    expect(nextInterval({ amount: 999, unit: 'weeks' })).toEqual({ amount: 999, unit: 'weeks' })
  })

  it('always waits longer than the step before', () => {
    for (const previous of [
      { amount: 1, unit: 'minutes' },
      { amount: 5, unit: 'hours' },
      { amount: 20, unit: 'days' },
      { amount: 999, unit: 'minutes' },
      { amount: 999, unit: 'hours' },
      { amount: 999, unit: 'days' },
    ] as const) {
      expect(intervalMs(nextInterval(previous))).toBeGreaterThan(intervalMs(previous))
    }
  })
})
