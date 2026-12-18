import { Rating } from '@shared/fsrs7'
import type { Rating as RatingValue } from '@shared/fsrs7'

/** The learner-facing name for each FSRS-7 rating, shared by the rating buttons and undo labels. */
export const RATING_LABELS: Readonly<Record<RatingValue, string>> = {
  [Rating.NotYet]: 'Not yet',
  [Rating.Hard]: 'Hard',
  [Rating.GotIt]: 'Got it',
  [Rating.Easy]: 'Easy',
}
