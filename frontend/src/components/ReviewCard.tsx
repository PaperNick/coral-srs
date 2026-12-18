import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react'
import { isCorrect, useCardAnswer } from '../hooks/useCardAnswer'
import type { PipView } from '../session'
import { store } from '../store'
import { AnswerCard } from './AnswerCard'
import { QUESTIONS } from './questions'
import type { ReviewCard as ReviewCardType } from '@shared/types'

/**
 * `pips` shows the word's two questions when it is asked both ways. A typed answer is graded
 * without writing anything; the session rates it when you continue.
 */
interface ReviewCardProps {
  item: ReviewCardType
  language: string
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
    check: async input => (await store.practiceAnswer(item.id, input, item.question_type)).correct,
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

  const { prompt } = QUESTIONS[item.question_type]
  const variant = item.question_type === 'meaning' ? 'meaning' : 'reading'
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
