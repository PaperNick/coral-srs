import { describe, expect, it } from 'vitest'
import { DEFAULT_SESSION_LENGTH, isSessionLength, limitOf, reviewBatch } from './sessionLength'

describe('isSessionLength', () => {
  it('accepts tens from 10 to 500, on or off', () => {
    expect(isSessionLength({ on: true, amount: 50 })).toBe(true)
    expect(isSessionLength({ on: false, amount: 500 })).toBe(true)
    expect(isSessionLength(DEFAULT_SESSION_LENGTH)).toBe(true)
  })

  it('rejects anything the stepper cannot make', () => {
    const bad = [
      null,
      {},
      { on: 1, amount: 50 },
      { on: true, amount: 5 },
      { on: true, amount: 55 },
      { on: true, amount: 510 },
      { on: true, amount: 12.5 },
    ]
    for (const length of bad) {
      expect(isSessionLength(length)).toBe(false)
    }
  })
})

describe('limitOf', () => {
  it('is the number of cards, or undefined for no limit', () => {
    expect(limitOf({ on: true, amount: 50 })).toBe(50)
    expect(limitOf({ on: false, amount: 50 })).toBeUndefined()
  })
})

describe('reviewBatch', () => {
  it('is what the next review takes', () => {
    expect(reviewBatch(12_345, 50)).toBe(50)
    expect(reviewBatch(12, 50)).toBe(12)
    expect(reviewBatch(12_345, undefined)).toBe(12_345)
    expect(reviewBatch(0, 50)).toBe(0)
  })
})
