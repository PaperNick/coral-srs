/** Return a new array with the items randomly shuffled (Fisher–Yates). */
export function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = current
  }
  return shuffled
}

/**
 * A copy of `items` where no two neighbors are `same`, when the items allow it: an item that
 * lands next to its twin moves to the nearest gap where it fits, later first, then earlier.
 * Best effort, and it always finishes.
 */
export function spreadApart<T>(items: readonly T[], same: (a: T, b: T) => boolean): T[] {
  const out = [...items]
  let moves = 0
  for (let index = 1; index < out.length && moves <= out.length * 2; index++) {
    if (!same(out[index - 1], out[index])) {
      continue
    }
    const [moved] = out.splice(index, 1)
    const fits = (gap: number) =>
      (gap === 0 || !same(out[gap - 1], moved)) && (gap === out.length || !same(out[gap], moved))
    const gaps = [
      ...Array.from({ length: out.length - index }, (_, offset) => index + 1 + offset),
      ...Array.from({ length: index }, (_, gap) => gap),
    ]
    const gap = gaps.find(fits)
    if (gap === undefined) {
      out.splice(index, 0, moved)
      continue
    }
    out.splice(gap, 0, moved)
    moves++
    // Things shifted: look again from the start.
    index = 0
  }
  return out
}
