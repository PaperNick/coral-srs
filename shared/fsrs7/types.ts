/** How well a review went, in the order FSRS numbers them. */
export const Rating = {
  NotYet: 1,
  Hard: 2,
  GotIt: 3,
  Easy: 4,
} as const

export type Rating = (typeof Rating)[keyof typeof Rating]

/** Every rating, weakest first. */
export const RATINGS: readonly Rating[] = Object.freeze([
  Rating.NotYet,
  Rating.Hard,
  Rating.GotIt,
  Rating.Easy,
])

export function isRating(value: unknown): value is Rating {
  return RATINGS.some(rating => rating === value)
}

/** Per-card memory state. Stabilities are in days; difficulty runs from 1 (easy) to 10 (hard). */
export interface MemoryState {
  readonly stabilityLong: number
  readonly stabilityShort: number
  readonly difficulty: number
}

export interface NewCard {
  readonly kind: 'new'
}

/** A reviewed card. Times are epoch milliseconds. */
export interface ReviewedCard extends MemoryState {
  readonly kind: 'review'
  readonly reviewedAt: number
  readonly dueAt: number
  readonly reps: number
  readonly lapses: number
}

export type Card = NewCard | ReviewedCard

export const NEW_CARD: NewCard = Object.freeze({ kind: 'new' })

/**
 * Result of rating a card. `elapsedDays` is time since the previous review (`0` for a new card);
 * `retrievability` is the chance of recall just before the review (`null` for a new card).
 */
export interface ReviewOutcome {
  readonly rating: Rating
  readonly card: ReviewedCard
  readonly intervalMs: number
  readonly elapsedDays: number
  readonly retrievability: number | null
}
