/** Cards read from the deck at once when a round picks its cards; bigger rounds read their own size. */
export const ROUND_WINDOW = 200

/**
 * Where in the deck a round looks for its cards. A window at a random place keeps rounds
 * different from each other even in a deck much bigger than the round, and a round as big as
 * the deck reads all of it.
 */
export function roundWindow(
  size: number,
  deckSize: number,
  random: () => number = Math.random
): { offset: number; limit: number } {
  if (deckSize <= 0) {
    return { offset: 0, limit: 0 }
  }
  const limit = Math.min(deckSize, Math.max(size, ROUND_WINDOW))
  const offset = Math.floor(random() * (deckSize - limit + 1))
  return { offset, limit }
}

/** The keys with `key` added; the same set when it is already there. */
export function withAnchored(anchored: ReadonlySet<string>, key: string): ReadonlySet<string> {
  return anchored.has(key) ? anchored : new Set(anchored).add(key)
}
