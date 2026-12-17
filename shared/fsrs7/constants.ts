/** Module edges use milliseconds; formulas use fractional days. */
export const MINUTE_MS = 60_000
export const DAY_MS = 24 * 60 * MINUTE_MS

/** Stability in days is roughly the interval at which recall falls to 90%. */
export const MIN_STABILITY_DAYS = 0.01
export const MAX_STABILITY_DAYS = 36_500

export const MIN_DIFFICULTY = 1
export const MAX_DIFFICULTY = 10

/** New cards start with this share of their long-term stability as short-term stability. */
export const SHORT_TERM_RATIO = 0.8

/** Keep recall strictly inside (0, 1) so later logarithms and powers stay finite. */
export const RECALL_EPSILON = 1e-5

export const MIN_DESIRED_RETENTION = 0.7
export const MAX_DESIRED_RETENTION = 0.97
export const DEFAULT_DESIRED_RETENTION = 0.9

export const DEFAULT_MAX_INTERVAL_DAYS = 36_500

/** Failed cards come back in minutes, not milliseconds. */
export const DEFAULT_MIN_INTERVAL_MS = MINUTE_MS
