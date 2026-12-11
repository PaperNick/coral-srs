import { describe, expect, it } from 'vitest'
import {
  describeSession,
  formatSession,
  isSessionSetting,
  LOW_MS,
  secondsLeft,
  sessionMinutesOf,
  spelledSession,
  stepClock,
  timerLabel,
  timerState,
} from './timer'

describe('stepClock', () => {
  it('counts down by the time that passed', () => {
    expect(stepClock(60_000, 250)).toBe(59_750)
  })

  it('stops at zero and never goes negative', () => {
    expect(stepClock(100, 5_000)).toBe(0)
    expect(stepClock(0, 250)).toBe(0)
  })

  it('ignores a clock that ran backwards', () => {
    expect(stepClock(60_000, -500)).toBe(60_000)
  })
})

describe('secondsLeft', () => {
  it('rounds up, so the clock only says 0:00 when time is really up', () => {
    expect(secondsLeft(60_000)).toBe(60)
    expect(secondsLeft(59_001)).toBe(60)
    expect(secondsLeft(1)).toBe(1)
    expect(secondsLeft(0)).toBe(0)
  })
})

describe('timerState', () => {
  it('is running with plenty of time', () => {
    expect(timerState(120_000, false)).toBe('running')
  })

  it('turns low for the last 30 seconds', () => {
    expect(timerState(LOW_MS, false)).toBe('low')
    expect(timerState(LOW_MS + 1, false)).toBe('running')
  })

  it('shows paused while stopped, but time up wins', () => {
    expect(timerState(120_000, true)).toBe('paused')
    expect(timerState(0, true)).toBe('up')
  })
})

describe('timerLabel', () => {
  it('names the time left, and says when it is paused or up', () => {
    expect(timerLabel('running', 161)).toBe('Time left 2:41')
    expect(timerLabel('low', 12)).toBe('Time left 0:12')
    expect(timerLabel('paused', 161)).toBe('Time left 2:41, paused')
    expect(timerLabel('up', 0)).toBe('Time is up')
  })
})

describe('isSessionSetting', () => {
  it('accepts a saved timer, on or off', () => {
    expect(isSessionSetting({ on: true, amount: 25, unit: 'minutes' })).toBe(true)
    expect(isSessionSetting({ on: false, amount: 2, unit: 'hours' })).toBe(true)
  })

  it('rejects anything the stepper cannot make', () => {
    const bad = [
      null,
      {},
      { on: 1, amount: 5, unit: 'minutes' },
      { on: true, amount: 0, unit: 'minutes' },
      { on: true, amount: 1000, unit: 'hours' },
      { on: true, amount: 2.5, unit: 'hours' },
      { on: true, amount: 5, unit: 'days' },
    ]
    for (const setting of bad) {
      expect(isSessionSetting(setting)).toBe(false)
    }
  })
})

describe('sessionMinutesOf', () => {
  it('is the length in minutes, or 0 when off', () => {
    expect(sessionMinutesOf({ on: true, amount: 25, unit: 'minutes' })).toBe(25)
    expect(sessionMinutesOf({ on: true, amount: 2, unit: 'hours' })).toBe(120)
    expect(sessionMinutesOf({ on: false, amount: 2, unit: 'hours' })).toBe(0)
  })
})

describe('session length in words', () => {
  it('reads like the clock on a button', () => {
    expect(formatSession(25)).toBe('25 min')
    expect(formatSession(60)).toBe('1h')
    expect(formatSession(80)).toBe('1h 20m')
    expect(formatSession(120)).toBe('2h')
  })

  it('says hours and minutes in a sentence', () => {
    expect(describeSession(5)).toBe('5 minutes')
    expect(describeSession(60)).toBe('1 hour')
    expect(describeSession(120)).toBe('2 hours')
    expect(describeSession(80)).toBe('1 hour 20 minutes')
  })

  it('spells a single number at the start of a sentence, digits past twenty or when mixed', () => {
    expect(spelledSession(5)).toBe('Five minutes')
    expect(spelledSession(60)).toBe('One hour')
    expect(spelledSession(25)).toBe('25 minutes')
    expect(spelledSession(80)).toBe('1 hour 20 minutes')
  })
})
