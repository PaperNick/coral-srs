/** A review limit that means "every due item": more than any deck holds. */
export const ALL_DUE_LIMIT = 1_000_000

/** Clamp negative or non-finite query limits to zero. */
export function normalizeLimit(limit: number): number {
  return Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : 0
}

/** Clamp negative or non-finite offsets to zero. */
export function normalizeOffset(offset: number | undefined): number {
  if (offset === undefined || !Number.isFinite(offset)) {
    return 0
  }
  return Math.max(0, Math.trunc(offset))
}

/** Return a usable keyset cursor id, or undefined when absent/invalid. */
export function normalizeAfterId(afterId: number | undefined | null): number | undefined {
  if (afterId === undefined || afterId === null || !Number.isFinite(afterId)) {
    return undefined
  }
  return afterId
}
