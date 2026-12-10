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

/** One practice card: type the reading, or check yourself when there is nothing to type. */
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
  const recall = item.readings.length === 0
  const answer = useCardAnswer({
    check: async (input, recalled) =>
      recall ? recalled === true : (await store.practiceAnswer(item.id, input)).correct,
    onSettled: outcome => (outcome.kind === 'shown' ? onShown() : onAnswered(isCorrect(outcome))),
    onOverride,
  })

  return (
    <AnswerCard
      item={item}
      variant={recall ? 'recall' : 'reading'}
      prompt={recall ? 'Do you know it?' : 'How does it sound?'}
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
