/** The review-steps row has three looks, by how many steps a deck has. */
export const ROOMY_UP_TO = 4
export const SHOWN_WHEN_COLLAPSED = 6
export const COLLAPSE_FROM = SHOWN_WHEN_COLLAPSED + 1

export type BucketDensity = 'roomy' | 'compact'

export function bucketDensity(steps: number): BucketDensity {
  return steps <= ROOMY_UP_TO ? 'roomy' : 'compact'
}

export interface BucketSplit<T> {
  shown: T[]
  hidden: T[]
  hiddenWords: number
  collapsible: boolean
}

/**
 * From 7 steps the collapsed row shows the first 6 and one cell with the words of all the rest;
 * `expanded` shows every step instead.
 */
export function splitBuckets<T extends { count: number }>(
  buckets: T[],
  expanded: boolean
): BucketSplit<T> {
  const collapsible = buckets.length >= COLLAPSE_FROM
  if (!collapsible || expanded) {
    return { shown: buckets, hidden: [], hiddenWords: 0, collapsible }
  }
  const hidden = buckets.slice(SHOWN_WHEN_COLLAPSED)
  return {
    shown: buckets.slice(0, SHOWN_WHEN_COLLAPSED),
    hidden,
    hiddenWords: hidden.reduce((sum, bucket) => sum + bucket.count, 0),
    collapsible,
  }
}

/** Accessible name of the "+N more" cell, e.g. "Show steps 7 to 14: 111 words". */
export function moreBucketLabel(total: number, hidden: number, words: number): string {
  const first = total - hidden + 1
  const steps = hidden === 1 ? `step ${first}` : `steps ${first} to ${total}`
  return `Show ${steps}: ${words} ${words === 1 ? 'word' : 'words'}`
}

/** Columns for the expanded grid: no more than `max`, with the rows as even as possible (14 steps, max 7: 2 rows of 7). */
export function balancedColumns(steps: number, max: number): number {
  const rows = Math.max(1, Math.ceil(steps / max))
  return Math.max(1, Math.ceil(steps / rows))
}
