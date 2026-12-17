/**
 * The 34 FSRS-7 parameters, their ranges, and a named view of them. Defaults and ranges follow
 * `models/fsrs_v7.py` in open-spaced-repetition/srs-benchmark. Parameters are plain arrays, as
 * optimizers produce; formulas read them through `Weights` under readable names.
 */

export const PARAMETER_COUNT = 34

export const DEFAULT_PARAMETERS: readonly number[] = Object.freeze([
  0.1104, 2.2395, 3.9221, 11.7841, 6.1686, 0.6457, 3.6807, 1.9795, 0.0, 1.3826, 0.7024, 0.5999,
  0.8146, 0.6398, 1.0, 1.3207, 0.6707, 3.8668, 0.4416, 0.0934, 1.8631, 0.6162, 1.0869, 0.1567,
  0.0801, 0.2421, 0.9464, 0.1433, 0.7145, 0.0, 0.5667, 0.3734, 0.5333, 0.3048,
])

/** Inclusive `[min, max]` per parameter index. */
const BOUNDS: readonly (readonly [number, number])[] = [
  [0.0001, 50],
  [0.0001, 100],
  [0.0001, 100],
  [0.0001, 100],
  [1, 10],
  [0.001, 4],
  [0.1, 4],
  [0, 4],
  [0, 1.2],
  [0.3, 3],
  [0.01, 1.5],
  [0.1, 1],
  [0, 3.5],
  [0, 1],
  [1, 7],
  [0, 4],
  [0, 2],
  [0.5, 6],
  [0.001, 1.5],
  [0.001, 1],
  [0, 5],
  [0, 1],
  [1, 7],
  [0.01, 0.25],
  [0.01, 0.95],
  [0.2, 0.85],
  [0.5, 0.99],
  [0.01, 1],
  [0.1, 1],
  [0, 0.9],
  [0.1, 1.1],
  [0, 1],
  [0, 0.6],
  [0, 0.6],
]

/** Pairs where the later parameter must not be smaller than the earlier one. */
const ORDERED_PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [25, 26],
]

/** Weights for one stability update (long-term or short-term). */
export interface StabilityWeights {
  readonly growthScale: number
  readonly growthStabilityDecay: number
  readonly growthRecallBoost: number
  readonly lapseScale: number
  readonly lapseStabilityExponent: number
  readonly lapseRecallExponent: number
  readonly hardPenalty: number
  readonly easyBonus: number
}

/** Named forgetting-curve weights; formulas live in `forgetting.ts`. */
export interface CurveWeights {
  readonly shortDecayScale: number
  readonly shortDecayStabilityExponent: number
  readonly shortRecallAtStability: number
  readonly longDecay: number
  readonly longRecallAtStability: number
  readonly longTimescaleDifficultyBias: number
  readonly shortWeightScale: number
  readonly shortWeightStabilityExponent: number
  readonly longWeightScale: number
  readonly longWeightStabilityExponent: number
  readonly longWeightDifficultyBias: number
}

/** Weights for initial and subsequent difficulty updates. */
export interface DifficultyWeights {
  readonly initialBase: number
  readonly initialGrowth: number
  readonly step: number
}

/** All 34 FSRS-7 parameters under readable names. */
export interface Weights {
  readonly initialStability: readonly [number, number, number, number]
  readonly difficulty: DifficultyWeights
  readonly stabilityLong: StabilityWeights
  readonly stabilityShort: StabilityWeights
  readonly curve: CurveWeights
}

function stabilityWeights(w: readonly number[], start: number): StabilityWeights {
  return {
    growthScale: w[start],
    growthStabilityDecay: w[start + 1],
    growthRecallBoost: w[start + 2],
    lapseScale: w[start + 3],
    lapseStabilityExponent: w[start + 4],
    lapseRecallExponent: w[start + 5],
    hardPenalty: w[start + 6],
    easyBonus: w[start + 7],
  }
}

function curveWeights(w: readonly number[]): CurveWeights {
  return {
    shortDecayScale: w[23],
    shortDecayStabilityExponent: w[33],
    shortRecallAtStability: w[25],
    longDecay: w[24],
    longRecallAtStability: w[26],
    longTimescaleDifficultyBias: w[32],
    shortWeightScale: w[27],
    shortWeightStabilityExponent: w[29],
    longWeightScale: w[28],
    longWeightStabilityExponent: w[30],
    longWeightDifficultyBias: w[31],
  }
}

/** Read a parameter array as named weights. The array must already be valid. */
export function toWeights(w: readonly number[]): Weights {
  return {
    initialStability: [w[0], w[1], w[2], w[3]],
    difficulty: { initialBase: w[4], initialGrowth: w[5], step: w[6] },
    stabilityLong: stabilityWeights(w, 7),
    stabilityShort: stabilityWeights(w, 15),
    curve: curveWeights(w),
  }
}

/** Everything wrong with a parameter array, as readable sentences; empty when it is usable. */
export function parameterProblems(values: readonly number[]): string[] {
  if (values.length !== PARAMETER_COUNT) {
    return [`FSRS-7 needs ${PARAMETER_COUNT} parameters, got ${values.length}.`]
  }

  const problems: string[] = []
  for (const [index, value] of values.entries()) {
    const [min, max] = BOUNDS[index]
    if (!Number.isFinite(value) || value < min || value > max) {
      problems.push(`Parameter ${index} must be between ${min} and ${max}, got ${value}.`)
    }
  }
  for (const [earlier, later] of ORDERED_PAIRS) {
    if (values[later] < values[earlier]) {
      problems.push(`Parameter ${later} must not be smaller than parameter ${earlier}.`)
    }
  }
  return problems
}

/** Validate a parameter array and read it as named weights; throws with every problem found. */
export function resolveWeights(values: readonly number[] = DEFAULT_PARAMETERS): Weights {
  const problems = parameterProblems(values)
  if (problems.length > 0) {
    throw new RangeError(`Invalid FSRS-7 parameters: ${problems.join(' ')}`)
  }
  return toWeights(values)
}
