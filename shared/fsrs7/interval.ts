import { recallAfter } from './forgetting'
import type { CurveWeights } from './parameters'
import type { MemoryState } from './types'

/** Enough halvings to pin a result down to well under a millisecond over any allowed range. */
const BISECTION_STEPS = 64

/**
 * Days until recall falls to `desiredRetention`.
 *
 * FSRS-7's two-part curve has no closed-form inverse, so this bisects on elapsed time. Recall only
 * ever falls as time passes, which is what makes bisection safe. If recall is still above the target
 * at `maxDays`, the answer is `maxDays`.
 */
export function daysUntilRecall(
  state: MemoryState,
  desiredRetention: number,
  curve: CurveWeights,
  maxDays: number
): number {
  const recallAt = (days: number) => recallAfter(state, days, curve).mixed
  if (recallAt(maxDays) >= desiredRetention) {
    return maxDays
  }

  let low = 0
  let high = maxDays
  for (let step = 0; step < BISECTION_STEPS; step += 1) {
    const middle = (low + high) / 2
    if (recallAt(middle) > desiredRetention) {
      low = middle
    } else {
      high = middle
    }
  }
  return (low + high) / 2
}
