import { isCorrect, useCardAnswer } from '../hooks/useCardAnswer'
import { store } from '../store'
import { AnswerCard } from './AnswerCard'
import type { Card } from '@shared/types'

interface PracticeCardProps {
  item: Card
  /** Language tag of the deck: picks the word's font and direction. */
  language: string
  autoplay: boolean
  markCorrect: boolean
  /** A typed answer or a self-grade. */
  onAnswered: (correct: boolean) => void
  /** "Show me": revealed without a score. */
  onShown: () => void
  /** "I was right" on a typed miss. */
  onOverride: () => void
  onNext: () => void
}

/** One practice card where you type the reading. */
export default function PracticeCard({
  item,
  language,
  autoplay,
  markCorrect,
  onAnswered,
  onShown,
  onOverride,
  onNext,
}: PracticeCardProps) {
  const answer = useCardAnswer({
    check: async input => (await store.practiceAnswer(item.id, input)).correct,
    onSettled: outcome => (outcome.kind === 'shown' ? onShown() : onAnswered(isCorrect(outcome))),
    onOverride,
  })

  return (
    <AnswerCard
      item={item}
      variant="reading"
      prompt="How does it sound?"
      shownSay="Here it is · not scored, it’ll come back"
      language={language}
      answer={answer}
      markCorrect={markCorrect}
      autoplay={autoplay}
      continueLabel="Next"
      onContinue={onNext}
    />
  )
}
