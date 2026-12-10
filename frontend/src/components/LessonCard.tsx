import { itemAudioSrc, playItemAudio, useAutoplay } from '../audio'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS } from '../shortcuts'
import {
  CardAction,
  CardBody,
  CardFace,
  DetailPanels,
  LearnedTag,
  ListenButton,
  RevealSlot,
  StudyCard,
} from './study'
import type { StudyVariant } from './study'
import type { ReviewCard } from '@shared/types'

const STEPS: Record<ReviewCard['question_type'], { variant: StudyVariant; prompt: string }> = {
  meaning: { variant: 'meaning', prompt: 'New word · what it means' },
  reading: { variant: 'reading', prompt: 'New word · how it sounds' },
  'self-grade': { variant: 'recall', prompt: 'New word' },
}

interface LessonCardProps {
  item: ReviewCard
  language: string
  isLast: boolean
  revealed: boolean
  autoplay: boolean
  onReveal: () => void
  onNext: () => void
}

/** One lesson step: the word, then "Show me" opens the answer with both panels, then continue. */
export default function LessonCard({
  item,
  language,
  isLast,
  revealed,
  autoplay,
  onReveal,
  onNext,
}: LessonCardProps) {
  const { variant, prompt } = STEPS[item.question_type]
  const hasAudio = itemAudioSrc(item) !== null
  const playAudio = hasAudio ? () => playItemAudio(item) : undefined

  useShortcut(SHORTCUTS.reveal, revealed ? onNext : onReveal)
  useShortcut(SHORTCUTS.playAudio, () => playItemAudio(item), revealed && hasAudio)
  useAutoplay(item, revealed && autoplay && item.question_type !== 'meaning')

  return (
    <StudyCard variant={variant}>
      <CardFace
        variant={variant}
        word={item.characters}
        lang={language}
        prompt={revealed ? undefined : prompt}
        audio={revealed ? <ListenButton available={hasAudio} onListen={playAudio} /> : undefined}
      >
        {revealed && <LearnedTag />}
      </CardFace>

      <CardBody variant={variant}>
        {revealed ? (
          <>
            <DetailPanels
              item={item}
              first={item.question_type === 'reading' ? 'reading' : 'meaning'}
              onListen={playAudio}
            />
            <CardAction onClick={onNext}>{isLast ? 'Finish lesson' : 'Continue'}</CardAction>
          </>
        ) : (
          <>
            <RevealSlot>Answer hidden</RevealSlot>
            <CardAction onClick={onReveal}>Show me</CardAction>
          </>
        )}
      </CardBody>
    </StudyCard>
  )
}
