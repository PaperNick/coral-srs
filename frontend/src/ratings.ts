import { Rating } from '@shared/fsrs7'
import type { Rating as RatingValue } from '@shared/fsrs7'
import { SHORTCUTS } from './shortcuts'

/** How many buttons a Check yourself review offers: Not yet and Got it, or all four ratings. */
export type RatingCount = 2 | 4

export const DEFAULT_RATING_COUNT: RatingCount = 2

export const isRatingCount = (value: unknown): value is RatingCount => value === 2 || value === 4

/** The learner-facing name for each FSRS-7 rating, shared by the rating buttons and undo labels. */
export const RATING_LABELS: Readonly<Record<RatingValue, string>> = {
  [Rating.NotYet]: 'Not yet',
  [Rating.Hard]: 'Hard',
  [Rating.GotIt]: 'Got it',
  [Rating.Easy]: 'Easy',
}

export interface RatingChoice {
  rating: RatingValue
  shortcut: string
}

/**
 * The ratings a Check yourself review offers, weakest first. Two buttons use the same keys as
 * practice; four add Hard and Easy.
 */
export const RATING_CHOICES: Readonly<Record<RatingCount, readonly RatingChoice[]>> = {
  2: [
    { rating: Rating.NotYet, shortcut: SHORTCUTS.twoButtonNotYet },
    { rating: Rating.GotIt, shortcut: SHORTCUTS.twoButtonGotIt },
  ],
  4: [
    { rating: Rating.NotYet, shortcut: SHORTCUTS.fourButtonNotYet },
    { rating: Rating.Hard, shortcut: SHORTCUTS.fourButtonHard },
    { rating: Rating.GotIt, shortcut: SHORTCUTS.fourButtonGotIt },
    { rating: Rating.Easy, shortcut: SHORTCUTS.fourButtonEasy },
  ],
}
