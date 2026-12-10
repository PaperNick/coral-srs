import { describe, expect, it } from 'vitest'
import { isSessionMinutes, LOW_MS, secondsLeft, stepClock, timerLabel, timerState } from './timer'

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

describe('isSessionMinutes', () => {
  it('accepts off and the four lengths only', () => {
    for (const minutes of [0, 3, 5, 10, 15]) {
      expect(isSessionMinutes(minutes)).toBe(true)
    }
    expect(isSessionMinutes(7)).toBe(false)
    expect(isSessionMinutes('5')).toBe(false)
  })
})
