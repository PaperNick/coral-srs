import styled from 'styled-components'
import { itemAudioSrc, playItemAudio, useAutoplay } from '../audio'
import { itemNounSingular } from '../format'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS, shortcutLabel } from '../shortcuts'
import { bp } from '../styles/tokens'
import {
  CardAction,
  CardActionsRow,
  CardBody,
  CardFace,
  CardQuiet,
  DetailPanels,
  LearnedTag,
  ListenButton,
  RevealSlot,
  StudyCard,
} from './study'
import type { StudyVariant } from './study'
import { Kbd } from './ui/Kbd'
import type { LessonStep } from '@shared/types'

const STEPS: Record<LessonStep['question_type'], { variant: StudyVariant; detail?: string }> = {
  meaning: { variant: 'meaning', detail: 'what it means' },
  reading: { variant: 'reading', detail: 'how it sounds' },
  'self-grade': { variant: 'recall' },
}

const Key = styled(Kbd)`
  margin-left: 8px;
  --kbd-bg: color-mix(in srgb, currentColor 14%, transparent);
  --kbd-fg: currentColor;

  @media ${bp.sm} {
    display: none;
  }
`

interface LessonCardProps {
  item: LessonStep
  language: string
  unit?: string
  isLast: boolean
  revealed: boolean
  autoplay: boolean
  onReveal: () => void
  onNext: () => void
  onKnown: () => void
}

/**
 * One lesson step: the item, then "Show me" opens the answer with both panels, then continue.
 * "I know this" is offered quietly under either, and skips the item.
 */
export default function LessonCard({
  item,
  language,
  unit,
  isLast,
  revealed,
  autoplay,
  onReveal,
  onNext,
  onKnown,
}: LessonCardProps) {
  const { variant, detail } = STEPS[item.question_type]
  const noun = itemNounSingular(unit)
  const prompt = detail ? `New ${noun} · ${detail}` : `New ${noun}`
  const hasAudio = itemAudioSrc(item) !== null
  const playAudio = hasAudio ? () => playItemAudio(item) : undefined

  useShortcut(SHORTCUTS.reveal, revealed ? onNext : onReveal)
  useShortcut(SHORTCUTS.knowThis, onKnown)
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
        <CardActionsRow>
          <CardQuiet type="button" onClick={onKnown}>
            I know this <Key>{shortcutLabel(SHORTCUTS.knowThis)}</Key>
          </CardQuiet>
        </CardActionsRow>
      </CardBody>
    </StudyCard>
  )
}
