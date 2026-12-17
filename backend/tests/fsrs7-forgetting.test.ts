import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { recallAfter } from '../../shared/fsrs7/forgetting'
import { resolveWeights } from '../../shared/fsrs7/parameters'
import type { MemoryState } from '../../shared/fsrs7/types'
import { assertClose } from './fsrs7-helpers'

const { curve } = resolveWeights()

/** The memory of a card after one Got it review, as the reference implementation computes it. */
const AFTER_GOOD: MemoryState = {
  stabilityLong: 3.9221,
  stabilityShort: 3.13768,
  difficulty: 3.5307239812763354,
}

describe('forgetting curve', () => {
  it('matches the reference implementation (golden values)', () => {
    const golden: [number, number, number, number][] = [
      [0, 1.0, 1.0, 0.99999],
      [1, 0.2898836046351281, 0.9868948104278069, 0.9371998379945955],
      [5, 0.2249641824851046, 0.9500812946335742, 0.898383577697978],
      [30, 0.1696330103259123, 0.8621514267214087, 0.8127792098533597],
    ]
    for (const [days, short, long, mixed] of golden) {
      const recall = recallAfter(AFTER_GOOD, days, curve)
      assertClose(recall.short, short, 1e-9, `short at ${days}d: `)
      assertClose(recall.long, long, 1e-9, `long at ${days}d: `)
      assertClose(recall.mixed, mixed, 1e-9, `mixed at ${days}d: `)
    }
  })

  it('starts just below certain recall and stays strictly inside (0, 1)', () => {
    assertClose(recallAfter(AFTER_GOOD, 0, curve).mixed, 0.99999, 1e-12)
    for (const days of [0, 0.01, 1, 100, 10_000, 1e9]) {
      const { mixed } = recallAfter(AFTER_GOOD, days, curve)
      assert.ok(mixed > 0 && mixed < 1, `recall at ${days}d was ${mixed}`)
    }
  })

  it('never rises as time passes', () => {
    const days = [0, 0.1, 0.5, 1, 2, 5, 10, 30, 100, 1000]
    const values = days.map(day => recallAfter(AFTER_GOOD, day, curve).mixed)
    values.slice(1).forEach((value, index) => assert.ok(value <= values[index]))
  })

  it('treats negative elapsed time as zero', () => {
    assert.deepEqual(recallAfter(AFTER_GOOD, -3, curve), recallAfter(AFTER_GOOD, 0, curve))
  })

  it('recalls more at the same age when stability is higher', () => {
    const stronger: MemoryState = { ...AFTER_GOOD, stabilityLong: 30, stabilityShort: 20 }
    assert.ok(recallAfter(stronger, 5, curve).mixed > recallAfter(AFTER_GOOD, 5, curve).mixed)
  })

  it('keeps the blended recall between its two components', () => {
    const { short, long, mixed } = recallAfter(AFTER_GOOD, 7, curve)
    assert.ok(mixed >= Math.min(short, long) - 1e-4)
    assert.ok(mixed <= Math.max(short, long) + 1e-4)
  })

  it('accepts fractional elapsed time, so same-day reviews are modelled', () => {
    const quarterDay = recallAfter(AFTER_GOOD, 0.25, curve).mixed
    assert.ok(quarterDay < recallAfter(AFTER_GOOD, 0, curve).mixed)
    assert.ok(quarterDay > recallAfter(AFTER_GOOD, 1, curve).mixed)
  })
})
