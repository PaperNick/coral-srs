import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { headlineAnswer } from '../answer'
import type { AnswerKind } from '../answer'
import { itemAudioSrc, playItemAudio, useAutoplay } from '../audio'
import { useShortcut } from '../hooks/useShortcut'
import type { PipView } from '../session'
import { SHORTCUTS } from '../shortcuts'
import { store } from '../store'
import {
  AnswerField,
  CardAction,
  CardActionsRow,
  CardBody,
  CardDetails,
  CardFace,
  CardQuiet,
  GradeButtons,
  ListenButton,
  ResultStrip,
  StripAction,
  StudyCard,
  WordPips,
} from './study'
import type { ResultTone, StudyVariant } from './study'
import { IconMeaning, IconReading, IconRight } from './ui'
import type { ReviewCard as ReviewCardType } from '@shared/types'

const QUESTION_ICON = { meaning: <IconMeaning />, reading: <IconReading /> }

/** How the card was answered. "Show me" and a recall grade carry no typed text. */
type Outcome =
  | { kind: 'typed'; correct: boolean; typed: string }
  | { kind: 'shown' }
  | { kind: 'graded'; correct: boolean }

const QUESTIONS: Record<
  ReviewCardType['question_type'],
  { variant: StudyVariant; prompt: string }
> = {
  meaning: { variant: 'meaning', prompt: 'What does it mean?' },
  reading: { variant: 'reading', prompt: 'How does it sound?' },
  'self-grade': { variant: 'recall', prompt: 'Do you know it?' },
}

const isCorrect = (outcome: Outcome): boolean => outcome.kind !== 'shown' && outcome.correct

const toneOf = (outcome: Outcome): ResultTone => {
  if (outcome.kind === 'shown') {
    return 'shown'
  }
  return isCorrect(outcome) ? 'ok' : 'no'
}

const SAY: Record<ResultTone, string> = {
  ok: 'Another layer.',
  no: 'Not yet. Let’s anchor it.',
  shown: 'Here it is · it’ll come back soon',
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

/** One review question: answer it, see the result, optionally override a miss, then continue. */
const ReviewCard = forwardRef<ReviewCardHandle, ReviewCardProps>(function ReviewCard(
  { item, language, pips, autoplay, markCorrect, onAnswered, onNext },
  ref
) {
  const [typed, setTyped] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const lockedRef = useRef(false)
  const committedRef = useRef(false)

  const { variant, prompt } = QUESTIONS[item.question_type]
  const kind: AnswerKind = item.question_type === 'meaning' ? 'meaning' : 'reading'
  const recall = item.question_type === 'self-grade'
  const hasAudio = itemAudioSrc(item) !== null

  const settle = async (input: string, recalled?: boolean) => {
    if (lockedRef.current) {
      return null
    }
    lockedRef.current = true
    try {
      const response = await store.reviewAnswer(item.id, input, item.question_type, recalled)
      return response.correct
    } catch {
      return recalled === true
    }
  }

  const submit = async () => {
    if (!typed.trim()) {
      inputRef.current?.focus()
      return
    }
    const correct = await settle(typed)
    if (correct !== null) {
      setOutcome({ kind: 'typed', correct, typed })
    }
  }

  const grade = async (recalled: boolean) => {
    const correct = await settle('', recalled)
    if (correct !== null) {
      setOutcome({ kind: 'graded', correct })
    }
  }

  // Revealing without an answer counts as a miss, so the word comes back.
  const showMe = () => {
    if (lockedRef.current) {
      return
    }
    lockedRef.current = true
    setOutcome({ kind: 'shown' })
  }

  const markAsRight = () => {
    setOutcome(previous => (previous?.kind === 'typed' ? { ...previous, correct: true } : previous))
  }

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

  const answering = outcome === null
  const typing = answering && !recall
  useShortcut(SHORTCUTS.submit, submit, typing)
  useShortcut(SHORTCUTS.missedIt, () => grade(false), answering && recall)
  useShortcut(SHORTCUTS.gotIt, () => grade(true), answering && recall)
  useShortcut(SHORTCUTS.next, advance, !answering)
  useShortcut(SHORTCUTS.playAudio, () => playItemAudio(item), !answering && hasAudio)
  useShortcut(SHORTCUTS.expandDetails, () => setDetailsOpen(open => !open), !answering && !recall)
  useAutoplay(item, !answering && autoplay && item.question_type !== 'meaning')

  const headline = headlineAnswer(item, kind, outcome?.kind === 'typed' ? outcome.typed : '')
  const playAudio = hasAudio ? () => playItemAudio(item) : undefined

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
        {recall ? (
          <GradeButtons
            variant={variant}
            onMissed={() => grade(false)}
            onGot={() => grade(true)}
            chosen={outcome?.kind === 'graded' ? (outcome.correct ? 'got' : 'missed') : undefined}
          />
        ) : (
          <>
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
                  say={SAY[toneOf(outcome)]}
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
          </>
        )}
        {outcome && <CardAction onClick={advance}>Continue</CardAction>}
      </CardBody>
    </StudyCard>
  )
})

export default ReviewCard
