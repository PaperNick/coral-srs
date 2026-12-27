import { itemAudioSrc, playItemAudio, useAutoplay } from '../audio'
import { itemNounSingular } from '../format'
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
import type { LessonStep } from '@shared/types'

const STEPS: Record<LessonStep['question_type'], { variant: StudyVariant; detail?: string }> = {
  meaning: { variant: 'meaning', detail: 'what it means' },
  reading: { variant: 'reading', detail: 'how it sounds' },
  'self-grade': { variant: 'recall' },
}

interface LessonCardProps {
  item: LessonStep
  language: string
  unit?: string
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
  unit,
  isLast,
  revealed,
  autoplay,
  onReveal,
  onNext,
}: LessonCardProps) {
  const { variant, detail } = STEPS[item.question_type]
  const noun = itemNounSingular(unit)
  const prompt = detail ? `New ${noun} · ${detail}` : `New ${noun}`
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
