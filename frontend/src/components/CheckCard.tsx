import { useRef, useState } from 'react'
import { headlineAnswer } from '../answer'
import type { AnswerKind } from '../answer'
import { itemAudioSrc, playItemAudio, useAutoplay } from '../audio'
import { useShortcut } from '../hooks/useShortcut'
import type { PipView } from '../session'
import { SHORTCUTS } from '../shortcuts'
import {
  CardAction,
  CardBody,
  CardDetails,
  CardFace,
  FlipCard,
  GradeButtons,
  ListenButton,
  ResultStrip,
  StudyCard,
  ThinkHint,
  WordPips,
} from './study'
import type { StudyVariant } from './study'
import { QUESTION_ICONS } from './questions'
import type { Card } from '@shared/types'
import styled from 'styled-components'

const THINK: Record<AnswerKind, string> = {
  meaning: 'Say it to yourself, then show the answer.',
  reading: 'Say it out loud, then show the answer.',
}

const Grade = styled.div`
  margin-top: 12px;
`

/**
 * `startRevealed` is used when Undo brings a graded card back; `onGrade` is the person's own grade.
 */
interface CheckCardProps {
  item: Card
  variant: StudyVariant
  prompt: string
  language: string
  pips?: { meaning: PipView; reading: PipView } | null
  autoplay: boolean
  startRevealed?: boolean
  onGrade: (recalled: boolean) => void
}

/**
 * Check yourself: recall the answer, Show answer turns the card over, then Not yet / Got it
 * grades it. A card with nothing to type has no answer to turn to, so it grades directly (and
 * offers Listen up front when the item has audio, since the sound is all there is to check).
 */
export function CheckCard({
  item,
  variant,
  prompt,
  language,
  pips,
  autoplay,
  startRevealed = false,
  onGrade,
}: CheckCardProps) {
  const [revealed, setRevealed] = useState(startRevealed)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [chosen, setChosen] = useState<'missed' | 'got'>()
  const gradedRef = useRef(false)
  const recall = variant === 'recall'
  const kind: AnswerKind = variant === 'meaning' ? 'meaning' : 'reading'
  const QuestionIcon = QUESTION_ICONS[kind]
  const hasAudio = itemAudioSrc(item) !== null
  const playAudio = hasAudio ? () => playItemAudio(item) : undefined
  const canGrade = recall || revealed

  const grade = (recalled: boolean) => {
    if (gradedRef.current) {
      return
    }
    gradedRef.current = true
    setChosen(recalled ? 'got' : 'missed')
    onGrade(recalled)
  }
  const reveal = () => setRevealed(true)

  useShortcut(SHORTCUTS.reveal, reveal, !recall && !revealed)
  useShortcut(SHORTCUTS.revealAlt, reveal, !recall && !revealed)
  useShortcut(SHORTCUTS.missedIt, () => grade(false), canGrade)
  useShortcut(SHORTCUTS.gotIt, () => grade(true), canGrade)
  useShortcut(SHORTCUTS.playAudio, () => playItemAudio(item), canGrade && hasAudio)
  useShortcut(SHORTCUTS.expandDetails, () => setDetailsOpen(open => !open), revealed && !recall)
  useAutoplay(item, revealed && autoplay)

  const front = (
    <StudyCard variant={variant}>
      <CardFace
        variant={variant}
        word={item.characters}
        lang={language}
        prompt={prompt}
        audio={recall && hasAudio ? <ListenButton onListen={playAudio} /> : undefined}
      >
        {!recall && <ThinkHint>{THINK[kind]}</ThinkHint>}
        {pips && <WordPips meaning={pips.meaning} reading={pips.reading} />}
      </CardFace>
      <CardBody variant={variant}>
        {recall ? (
          <GradeButtons
            variant={variant}
            chosen={chosen}
            onMissed={() => grade(false)}
            onGot={() => grade(true)}
          />
        ) : (
          <CardAction onClick={reveal}>Show answer</CardAction>
        )}
      </CardBody>
    </StudyCard>
  )
  if (recall) {
    return front
  }

  const headline = headlineAnswer(item, kind, '')
  const back = (
    <StudyCard variant={variant}>
      <CardFace
        variant={variant}
        word={item.characters}
        lang={language}
        compact
        audio={<ListenButton available={hasAudio} onListen={playAudio} />}
      />
      <CardBody variant={variant}>
        <ResultStrip
          tone="shown"
          say="Here it is"
          answer={headline.text}
          mono={kind === 'reading'}
          more={headline.more}
          onMore={() => setDetailsOpen(true)}
          icon={<QuestionIcon />}
        />
        <CardDetails
          item={item}
          open={detailsOpen}
          onToggle={() => setDetailsOpen(open => !open)}
          onListen={playAudio}
        />
        <Grade>
          <GradeButtons
            variant={variant}
            chosen={chosen}
            onMissed={() => grade(false)}
            onGot={() => grade(true)}
          />
        </Grade>
      </CardBody>
    </StudyCard>
  )
  return <FlipCard flipped={revealed} front={front} back={back} />
}
