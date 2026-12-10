import type { QuestionType } from '@shared/types'
import type { StudyVariant } from './study'

/** The card and the prompt for each question a review asks. */
export const QUESTIONS: Record<QuestionType, { variant: StudyVariant; prompt: string }> = {
  meaning: { variant: 'meaning', prompt: 'What does it mean?' },
  reading: { variant: 'reading', prompt: 'How does it sound?' },
  'self-grade': { variant: 'recall', prompt: 'Do you know it?' },
}
