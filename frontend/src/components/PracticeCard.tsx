import { isCorrect, useCardAnswer } from '../hooks/useCardAnswer'
import { store } from '../store'
import { AnswerCard } from './AnswerCard'
import { QUESTIONS } from './questions'
import type { ReviewCard } from '@shared/types'

/**
 * `endsRound` changes the continue button to "Finish round"; `onShown` is the no-score "Show me" path.
 */
interface PracticeCardProps {
  item: ReviewCard
  language: string
  autoplay: boolean
  markCorrect: boolean
  onAnswered: (correct: boolean) => void
  onShown: () => void
  onOverride: () => void
  endsRound?: boolean
  onNext: () => void
}

/** One practice card where you type the meaning or the reading. */
export default function PracticeCard({
  item,
  language,
  autoplay,
  markCorrect,
  onAnswered,
  onShown,
  onOverride,
  endsRound = false,
  onNext,
}: PracticeCardProps) {
  const answer = useCardAnswer({
    check: async input => (await store.practiceAnswer(item.id, input, item.question_type)).correct,
    onSettled: outcome => (outcome.kind === 'shown' ? onShown() : onAnswered(isCorrect(outcome))),
    onOverride,
  })

  return (
    <AnswerCard
      item={item}
      variant={item.question_type === 'meaning' ? 'meaning' : 'reading'}
      prompt={QUESTIONS[item.question_type].prompt}
      shownSay="Here it is · not scored, it’ll come back"
      language={language}
      answer={answer}
      markCorrect={markCorrect}
      autoplay={autoplay && item.question_type !== 'meaning'}
      continueLabel={endsRound ? 'Finish round' : 'Next'}
      onContinue={onNext}
    />
  )
}
