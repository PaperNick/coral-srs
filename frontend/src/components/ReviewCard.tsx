import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react'
import { isCorrect, useCardAnswer } from '../hooks/useCardAnswer'
import type { PipView } from '../session'
import { store } from '../store'
import { AnswerCard } from './AnswerCard'
import type { StudyVariant } from './study'
import type { ReviewCard as ReviewCardType } from '@shared/types'

const QUESTIONS: Record<
  ReviewCardType['question_type'],
  { variant: StudyVariant; prompt: string }
> = {
  meaning: { variant: 'meaning', prompt: 'What does it mean?' },
  reading: { variant: 'reading', prompt: 'How does it sound?' },
  'self-grade': { variant: 'recall', prompt: 'Do you know it?' },
}

interface ReviewCardProps {
  item: ReviewCardType
  /** Language tag of the deck: picks the word's font and direction. */
  language: string
  /** This word's two questions, when it is asked both ways. */
  pips: { meaning: PipView; reading: PipView } | null
  autoplay: boolean
  markCorrect: boolean
  onAnswered: (correct: boolean) => void
  onNext: () => void
}

/** Imperative commit for finishing mid-card. */
export interface ReviewCardHandle {
  commit: () => void
}

/** One review question. The result counts when you continue, so "I was right" can still change it. */
const ReviewCard = forwardRef<ReviewCardHandle, ReviewCardProps>(function ReviewCard(
  { item, language, pips, autoplay, markCorrect, onAnswered, onNext },
  ref
) {
  const answer = useCardAnswer({
    check: async (input, recalled) =>
      (await store.reviewAnswer(item.id, input, item.question_type, recalled)).correct,
  })
  const { outcome } = answer
  const committedRef = useRef(false)

  // Report the result once, so advancing and finishing early cannot both count it.
  const commit = useCallback(() => {
    if (committedRef.current || !outcome) {
      return
    }
    committedRef.current = true
    onAnswered(isCorrect(outcome))
  }, [outcome, onAnswered])
  useImperativeHandle(ref, () => ({ commit }), [commit])

  const advance = () => {
    commit()
    onNext()
  }

  const { variant, prompt } = QUESTIONS[item.question_type]
  return (
    <AnswerCard
      item={item}
      variant={variant}
      prompt={prompt}
      shownSay="Here it is · it’ll come back soon"
      language={language}
      pips={pips}
      answer={answer}
      markCorrect={markCorrect}
      autoplay={autoplay && item.question_type !== 'meaning'}
      continueLabel="Continue"
      onContinue={advance}
    />
  )
})

export default ReviewCard
