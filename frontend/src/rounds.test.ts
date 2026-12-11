import { describe, expect, it } from 'vitest'
import { ROUND_WINDOW, roundWindow, withAnchored } from './rounds'

describe('roundWindow', () => {
  it('reads the whole deck when the round is as big as the deck', () => {
    expect(roundWindow(3, 3, () => 0.9)).toEqual({ offset: 0, limit: 3 })
    expect(roundWindow(30, 30, () => 0.5)).toEqual({ offset: 0, limit: 30 })
  })

  it('places a window of at least the round size at a random spot inside the deck', () => {
    expect(roundWindow(50, 2000, () => 0)).toEqual({ offset: 0, limit: ROUND_WINDOW })
    expect(roundWindow(50, 2000, () => 0.99999999)).toEqual({
      offset: 2000 - ROUND_WINDOW,
      limit: ROUND_WINDOW,
    })
    expect(roundWindow(500, 2000, () => 0.5).limit).toBe(500)
  })

  it('never reaches past the end of the deck', () => {
    for (const random of [0, 0.25, 0.5, 0.75, 0.9999]) {
      const { offset, limit } = roundWindow(50, 260, () => random)
      expect(offset).toBeGreaterThanOrEqual(0)
      expect(offset + limit).toBeLessThanOrEqual(260)
    }
  })

  it('reads nothing from an empty deck', () => {
    expect(roundWindow(50, 0)).toEqual({ offset: 0, limit: 0 })
  })
})

describe('withAnchored', () => {
  it('adds an id without changing the set it was given', () => {
    const before = new Set(['1:reading'])
    const after = withAnchored(before, '2:meaning')

    expect([...after]).toEqual(['1:reading', '2:meaning'])
    expect([...before]).toEqual(['1:reading'])
  })

  it('keeps the same set when the id is already there', () => {
    const before = new Set(['1:reading'])
    expect(withAnchored(before, '1:reading')).toBe(before)
  })
})
