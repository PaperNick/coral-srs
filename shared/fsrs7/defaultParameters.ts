/**
 * The published FSRS-7 default weights, kept separate from the scheduler math and validation in
 * `parameters.ts` so they are easy to inspect and replace.
 *
 * Values follow `models/fsrs_v7.py` in open-spaced-repetition/srs-benchmark. The order is the
 * FSRS parameter order; `toWeights()` in `./parameters.ts` maps each index to its readable name.
 * A deck can override these with `srs.parameters` (validated by `parameterProblems`).
 */

/** The model version these weights belong to. Stored with each review for future comparisons. */
export const FSRS_VERSION = 7

/** Bumped when the default weights below change. */
export const DEFAULT_PARAMETER_VERSION = 1

export const DEFAULT_PARAMETERS: readonly number[] = Object.freeze([
  // Initial stability for Not yet, Hard, Got it, Easy (w0-w3)
  0.1104, 2.2395, 3.9221, 11.7841,
  // Initial difficulty: base, growth, step (w4-w6)
  6.1686, 0.6457, 3.6807,
  // Long-term stability update: growth scale/decay/recall boost, lapse terms, hard/easy (w7-w14)
  1.9795, 0.0, 1.3826, 0.7024, 0.5999, 0.8146, 0.6398, 1.0,
  // Short-term stability update, same order as long-term (w15-w22)
  1.3207, 0.6707, 3.8668, 0.4416, 0.0934, 1.8631, 0.6162, 1.0869,
  // Forgetting curve and its half-life weights (w23-w33)
  0.1567, 0.0801, 0.2421, 0.9464, 0.1433, 0.7145, 0.0, 0.5667, 0.3734, 0.5333, 0.3048,
])
