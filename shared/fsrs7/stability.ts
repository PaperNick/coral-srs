import {
  MAX_DIFFICULTY,
  MAX_STABILITY_DAYS,
  MIN_STABILITY_DAYS,
  SHORT_TERM_RATIO,
} from './constants'
import { clamp } from './numeric'
import type { StabilityWeights, Weights } from './parameters'
import { Rating } from './types'

const GROWTH_SCALE_OFFSET = 1.5

function clampStability(days: number): number {
  return clamp(days, MIN_STABILITY_DAYS, MAX_STABILITY_DAYS)
}

export interface InitialStability {
  readonly long: number
  readonly short: number
}

export function initialStability(rating: Rating, w: Weights): InitialStability {
  const long = clampStability(w.initialStability[rating - 1])
  return { long, short: clampStability(SHORT_TERM_RATIO * long) }
}

function stabilityAfterLapse(current: number, recall: number, w: StabilityWeights): number {
  const lapse =
    w.lapseScale *
    ((current + 1) ** w.lapseStabilityExponent - 1) *
    Math.exp((1 - recall) * w.lapseRecallExponent)
  return Math.min(current, lapse)
}

function stabilityGrowth(
  current: number,
  difficulty: number,
  recall: number,
  rating: Rating,
  w: StabilityWeights
): number {
  const hardPenalty = rating === Rating.Hard ? w.hardPenalty : 1
  const easyBonus = rating === Rating.Easy ? w.easyBonus : 1
  return (
    1 +
    Math.exp(w.growthScale - GROWTH_SCALE_OFFSET) *
      (MAX_DIFFICULTY + 1 - difficulty) *
      current ** -w.growthStabilityDecay *
      (Math.exp((1 - recall) * w.growthRecallBoost) - 1) *
      hardPenalty *
      easyBonus
  )
}

/**
 * Stability after a reviewed card is rated. A miss shrinks it to the lapse value; a pass grows it,
 * more for lower recall and easier ratings, but never below the lapse value.
 */
export function nextStability(
  stability: number,
  difficulty: number,
  recall: number,
  rating: Rating,
  w: StabilityWeights
): number {
  const current = clampStability(stability)
  const afterLapse = stabilityAfterLapse(current, recall, w)
  if (rating === Rating.NotYet) {
    return clampStability(afterLapse)
  }

  const growth = stabilityGrowth(current, difficulty, recall, rating, w)
  return clampStability(Math.max(afterLapse, current * growth))
}

/** After a miss the short-term stability may not exceed this share of the new long-term one. */
export function capShortAfterLapse(short: number, long: number): number {
  return clampStability(Math.min(short, SHORT_TERM_RATIO * long))
}
