import { useState } from 'react'
import { headlineAnswer } from '../answer'
import type { AnswerKind } from '../answer'
import { itemAudioSrc, playItemAudio, useAutoplay } from '../audio'
import { isCorrect } from '../hooks/useCardAnswer'
import type { CardAnswer, Outcome } from '../hooks/useCardAnswer'
import { useShortcut } from '../hooks/useShortcut'
import type { PipView } from '../session'
import { SHORTCUTS } from '../shortcuts'
import {
  AnswerField,
  CardAction,
  CardActionsRow,
  CardBody,
  CardDetails,
  CardFace,
  CardQuiet,
  ListenButton,
  ResultStrip,
  StripAction,
  StudyCard,
  WordPips,
} from './study'
import type { ResultTone } from './study'
import { IconMeaning, IconReading, IconRight } from './ui'
import type { Card } from '@shared/types'

const QUESTION_ICON = { meaning: <IconMeaning />, reading: <IconReading /> }

const toneOf = (outcome: Outcome): ResultTone => {
  if (outcome.kind === 'shown') {
    return 'shown'
  }
  return isCorrect(outcome) ? 'ok' : 'no'
}

const sayFor = (outcome: Outcome, shownSay: string): string => {
  if (outcome.kind === 'shown') {
    return shownSay
  }
  return isCorrect(outcome) ? 'Another layer.' : 'Not yet. Let’s anchor it.'
}

export interface AnswerCardProps {
  item: Card
  /** What is asked: meaning (paper) or reading (deep water). */
  variant: 'meaning' | 'reading'
  prompt: string
  /** The strip's caption after "Show me". */
  shownSay: string
  /** Language tag of the deck: picks the word's font and direction. */
  language: string
  /** This word's two questions, when it is asked both ways. */
  pips?: { meaning: PipView; reading: PipView } | null
  answer: CardAnswer
  /** Offer "I was right" on a typed miss. */
  markCorrect: boolean
  /** Play the word's audio as soon as the card is answered. */
  autoplay: boolean
  continueLabel: string
  onContinue: () => void
}

/**
 * One question card, from asking to result: the field (or Not yet / Got it), the strip, the
 * details and the way on. Review and practice share it; they differ in what they do with the answer.
 */
export function AnswerCard({
  item,
  variant,
  prompt,
  shownSay,
  language,
  pips,
  answer,
  markCorrect,
  autoplay,
  continueLabel,
  onContinue,
}: AnswerCardProps) {
  const { typed, setTyped, outcome, inputRef, submit, showMe, markAsRight } = answer
  const kind: AnswerKind = variant
  const answering = outcome === null
  const hasAudio = itemAudioSrc(item) !== null
  const playAudio = hasAudio ? () => playItemAudio(item) : undefined
  const [detailsOpen, setDetailsOpen] = useState(false)

  useShortcut(SHORTCUTS.submit, submit, answering)
  useShortcut(SHORTCUTS.next, onContinue, !answering)
  useShortcut(SHORTCUTS.playAudio, () => playItemAudio(item), !answering && hasAudio)
  useShortcut(SHORTCUTS.expandDetails, () => setDetailsOpen(open => !open), !answering)
  useAutoplay(item, !answering && autoplay)

  const headline = headlineAnswer(item, kind, outcome?.kind === 'typed' ? outcome.typed : '')

  return (
    <StudyCard variant={variant}>
      <CardFace
        variant={variant}
        word={item.characters}
        lang={language}
        prompt={answering ? prompt : undefined}
        audio={answering ? undefined : <ListenButton available={hasAudio} onListen={playAudio} />}
      >
        {answering && pips && <WordPips meaning={pips.meaning} reading={pips.reading} />}
      </CardFace>

      <CardBody variant={variant}>
        {outcome?.kind !== 'shown' && (
          <AnswerField
            ref={inputRef}
            kind={kind}
            value={typed}
            state={outcome?.kind === 'typed' ? (outcome.correct ? 'ok' : 'no') : 'idle'}
            onChange={event => setTyped(event.target.value)}
            onSubmit={submit}
            autoFocus
          />
        )}
        {outcome ? (
          <>
            <ResultStrip
              tone={toneOf(outcome)}
              say={sayFor(outcome, shownSay)}
              answer={headline.text}
              mono={kind === 'reading'}
              more={headline.more}
              onMore={() => setDetailsOpen(true)}
              icon={outcome.kind === 'shown' ? QUESTION_ICON[kind] : undefined}
              action={
                markCorrect && outcome.kind === 'typed' && !outcome.correct ? (
                  <StripAction type="button" onClick={markAsRight}>
                    <IconRight />I was right
                  </StripAction>
                ) : undefined
              }
            />
            <CardDetails
              item={item}
              open={detailsOpen}
              onToggle={() => setDetailsOpen(open => !open)}
              hits={{ [kind]: headline.hit }}
              onListen={playAudio}
            />
          </>
        ) : (
          <CardActionsRow>
            <CardQuiet type="button" onClick={showMe}>
              Show me
            </CardQuiet>
          </CardActionsRow>
        )}
        {outcome && <CardAction onClick={onContinue}>{continueLabel}</CardAction>}
      </CardBody>
    </StudyCard>
  )
}
