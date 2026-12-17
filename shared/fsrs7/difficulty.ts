import { MAX_DIFFICULTY, MIN_DIFFICULTY } from './constants'
import { clamp } from './numeric'
import type { DifficultyWeights } from './parameters'
import { Rating } from './types'

/** Got it is neutral: lower ratings raise difficulty, higher ratings lower it. */
const NEUTRAL_RATING = Rating.GotIt
/** A lapse is scaled by recall plus this, so forgetting a well-known card hurts more. */
const LAPSE_RECALL_OFFSET = 0.1
/** Pulls difficulty slightly toward the Easy-first anchor after each review. */
const MEAN_REVERSION = 0.01

function unclampedInitialDifficulty(rating: Rating, w: DifficultyWeights): number {
  return w.initialBase - Math.exp(w.initialGrowth * (rating - 1)) + 1
}

function dampedDifficulty(
  difficulty: number,
  rating: Rating,
  recall: number,
  w: DifficultyWeights
): number {
  const lapseScale = rating === Rating.NotYet ? recall + LAPSE_RECALL_OFFSET : 1
  const step = -w.step * (rating - NEUTRAL_RATING) * lapseScale
  // Linear damping: moves shrink as difficulty nears the top, so it never overshoots.
  return difficulty + (step * (MAX_DIFFICULTY - difficulty)) / (MAX_DIFFICULTY - MIN_DIFFICULTY)
}

export function initialDifficulty(rating: Rating, w: DifficultyWeights): number {
  return clamp(unclampedInitialDifficulty(rating, w), MIN_DIFFICULTY, MAX_DIFFICULTY)
}

/** Difficulty after a later review, given the recall just before it. */
export function nextDifficulty(
  difficulty: number,
  rating: Rating,
  recall: number,
  w: DifficultyWeights
): number {
  const anchor = unclampedInitialDifficulty(Rating.Easy, w)
  const damped = dampedDifficulty(difficulty, rating, recall, w)
  const reverted = MEAN_REVERSION * anchor + (1 - MEAN_REVERSION) * damped
  return clamp(reverted, MIN_DIFFICULTY, MAX_DIFFICULTY)
}
