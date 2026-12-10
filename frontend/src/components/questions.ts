import type { ComponentType } from 'react'
import type { LucideProps } from 'lucide-react'
import type { AnswerKind } from '../answer'
import type { QuestionType } from '@shared/types'
import { IconMeaning, IconReading } from './ui'
import type { StudyVariant } from './study'

/** The card and the prompt for each question a review asks. */
export const QUESTIONS: Record<QuestionType, { variant: StudyVariant; prompt: string }> = {
  meaning: { variant: 'meaning', prompt: 'What does it mean?' },
  reading: { variant: 'reading', prompt: 'How does it sound?' },
  'self-grade': { variant: 'recall', prompt: 'Do you know it?' },
}

/** The icon beside a typed answer, matching the question's card face. */
export const QUESTION_ICONS: Record<AnswerKind, ComponentType<LucideProps>> = {
  meaning: IconMeaning,
  reading: IconReading,
}
