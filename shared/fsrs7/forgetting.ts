import { RECALL_EPSILON } from './constants'
import { clamp } from './numeric'
import type { CurveWeights } from './parameters'
import type { MemoryState } from './types'

/** Recall from the short and long components, plus their blended chance (`mixed`). */
export interface Recall {
  readonly short: number
  readonly long: number
  readonly mixed: number
}

const MIN_DECAY = 0.01
const MAX_DECAY = 0.95
/** Keeps the short component's scale factor finite when its decay is tiny. */
const MAX_SCALE_EXPONENT = 60
const SHORT_DECAY_EXPONENT_OFFSET = 0.3
const LONG_TIMESCALE_BIAS_OFFSET = 0.3
const LONG_WEIGHT_BIAS_OFFSET = 0.5
/** Difficulty 5 is the neutral point: harder cards bend the long component away from it. */
const NEUTRAL_DIFFICULTY = 5

function shortComponent(state: MemoryState, elapsedDays: number, curve: CurveWeights): number {
  const decay = clamp(
    curve.shortDecayScale *
      state.stabilityShort ** (curve.shortDecayStabilityExponent - SHORT_DECAY_EXPONENT_OFFSET),
    MIN_DECAY,
    MAX_DECAY
  )
  const scale =
    Math.exp(Math.min(Math.log(curve.shortRecallAtStability) / -decay, MAX_SCALE_EXPONENT)) - 1
  return (1 + (scale * elapsedDays) / state.stabilityShort) ** -decay
}

function longComponent(state: MemoryState, elapsedDays: number, curve: CurveWeights): number {
  const decay = clamp(curve.longDecay, MIN_DECAY, MAX_DECAY)
  const scale = curve.longRecallAtStability ** (-1 / decay) - 1
  const timescale = Math.exp(
    (state.difficulty - NEUTRAL_DIFFICULTY) *
      (curve.longTimescaleDifficultyBias - LONG_TIMESCALE_BIAS_OFFSET)
  )
  return (1 + scale * (elapsedDays / state.stabilityLong) * timescale) ** -decay
}

function shortWeight(state: MemoryState, curve: CurveWeights): number {
  return curve.shortWeightScale * state.stabilityShort ** -curve.shortWeightStabilityExponent
}

function longWeight(state: MemoryState, curve: CurveWeights): number {
  return (
    curve.longWeightScale *
    state.stabilityLong ** curve.longWeightStabilityExponent *
    Math.exp(
      (state.difficulty - NEUTRAL_DIFFICULTY) *
        (curve.longWeightDifficultyBias - LONG_WEIGHT_BIAS_OFFSET)
    )
  )
}

/** Chance of recall `elapsedDays` after the last review. Fractional days are allowed. */
export function recallAfter(state: MemoryState, elapsedDays: number, curve: CurveWeights): Recall {
  const elapsed = Math.max(elapsedDays, 0)
  const short = shortComponent(state, elapsed, curve)
  const long = longComponent(state, elapsed, curve)
  const weightShort = shortWeight(state, curve)
  const weightLong = longWeight(state, curve)

  const blended = (weightShort * short + weightLong * long) / (weightShort + weightLong)
  const mixed = blended * (1 - 2 * RECALL_EPSILON) + RECALL_EPSILON
  return { short, long, mixed }
}
