import type { AnswerMode } from '@shared/types'

/** The learner-facing name for each way a deck can be answered. */
export const ANSWER_MODE_LABELS: Readonly<Record<AnswerMode, string>> = {
  check: 'Check yourself',
  type: 'Type it',
}
