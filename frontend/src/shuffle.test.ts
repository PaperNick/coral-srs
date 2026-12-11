import { afterEach, describe, expect, it, vi } from 'vitest'
import { shuffle, spreadApart } from './shuffle'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('shuffle', () => {
  it('returns a new array and leaves the input untouched', () => {
    const items = [1, 2, 3, 4, 5]

    const result = shuffle(items)

    expect(result).not.toBe(items)
    expect(items).toEqual([1, 2, 3, 4, 5])
  })

  it('keeps every item exactly once', () => {
    const items = ['a', 'b', 'c', 'd', 'e']

    const result = shuffle(items)

    expect([...result].sort()).toEqual([...items].sort())
  })

  it('follows Fisher–Yates for a known random sequence', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)

    expect(shuffle(['a', 'b', 'c'])).toEqual(['b', 'c', 'a'])
  })

  it('handles empty and single-item arrays', () => {
    expect(shuffle([])).toEqual([])
    expect(shuffle(['only'])).toEqual(['only'])
  })
})

describe('spreadApart', () => {
  const same = (a: string, b: string) => a[0] === b[0]
  const neighbors = (items: string[]) => items.some((item, i) => i > 0 && same(items[i - 1], item))

  it('moves twins apart and keeps every item', () => {
    const result = spreadApart(['a1', 'a2', 'b1', 'b2', 'c1', 'c2'], same)

    expect(neighbors(result)).toBe(false)
    expect([...result].sort()).toEqual(['a1', 'a2', 'b1', 'b2', 'c1', 'c2'])
  })

  it('leaves an order alone when no twins touch', () => {
    expect(spreadApart(['a1', 'b1', 'a2', 'b2'], same)).toEqual(['a1', 'b1', 'a2', 'b2'])
  })

  it('keeps twins apart after any shuffle of several pairs', () => {
    const pairs = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'd1', 'd2', 'e1', 'e2']
    for (let run = 0; run < 200; run++) {
      expect(neighbors(spreadApart(shuffle(pairs), same))).toBe(false)
    }
  })

  it('does what it can when there is nothing to put between twins', () => {
    expect(spreadApart(['a1', 'a2'], same)).toEqual(['a1', 'a2'])
    expect(spreadApart([], same)).toEqual([])
  })
})
