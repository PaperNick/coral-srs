import { useCallback, useState } from 'react'
import { usePracticeQueue } from '../hooks/usePracticeQueue'
import { useSessionTimer } from '../hooks/useSessionTimer'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS } from '../shortcuts'
import { emptyTally, practiceSummary, stepKey, tallyAnswer, tallyOverride } from '../practice'
import type { PracticeSummaryData, PracticeTally } from '../practice'
import { withAnchored } from '../rounds'
import type { SessionMinutes } from '../timer'
import { CheckCard } from './CheckCard'
import LoadingView from './LoadingView'
import PracticeCard from './PracticeCard'
import { PracticeSummary } from './PracticeSummary'
import { QUESTIONS } from './questions'
import {
  Pausable,
  PausedPanel,
  RoundBar,
  SessionColumn,
  SessionFooter,
  Tally,
  TimesUpNotice,
  UndoButton,
} from './study'
import { Button } from './ui'
import type { AnswerMode, PracticeFocus, ReviewCard } from '@shared/types'

/** How many cards later a miss, or a card shown without a score, comes back. */
const MISS_RETURNS_AFTER = 4
const SHOWN_RETURNS_AFTER = 2

/**
 * `sessionLimit` undefined is endless; `deckSize` sizes the round; `focus` picks the questions.
 */
interface PracticeProps {
  dataset: string
  language: string
  answerMode: AnswerMode
  sessionMinutes: SessionMinutes
  sessionLimit: number | undefined
  deckSize: number
  focus: PracticeFocus
  autoplay: boolean
  markCorrect: boolean
  onStop: () => void
  onMore: () => void
}

/**
 * `requeued` is true when the grade was a miss, so Undo removes the extra copy.
 */
interface UndoPoint {
  label: string
  card: ReviewCard
  tally: PracticeTally
  anchored: ReadonlySet<string>
  requeued: boolean
}

/** Practice: a round of cards that each have to be right once, or endless, until you finish. */
export default function Practice({
  dataset,
  language,
  answerMode,
  sessionMinutes,
  sessionLimit,
  deckSize,
  focus,
  autoplay,
  markCorrect,
  onStop,
  onMore,
}: PracticeProps) {
  const [tally, setTally] = useState(emptyTally)
  const [summary, setSummary] = useState<PracticeSummaryData | null>(null)
  // Read once, so changing a setting mid-session only affects the next session.
  const [options] = useState(() => ({ roundLimit: sessionLimit, deckSize, focus }))
  /** The cards that have been right once; a round is over when this is the round's size. */
  const [anchored, setAnchored] = useState<ReadonlySet<string>>(new Set())
  const { current, roundTotal, turn, startedAt, advance, requeue, returnTo } = usePracticeQueue(
    dataset,
    onStop,
    options
  )
  const size = roundTotal
  const roundDone = size !== undefined && anchored.size >= size
  const [undoPoint, setUndoPoint] = useState<UndoPoint | null>(null)
  /** The card on screen came back from Undo: it starts already turned to its answer. */
  const [returned, setReturned] = useState(false)
  const timer = useSessionTimer(sessionMinutes, current !== null && !summary)

  const answered = useCallback(
    (correct: boolean) => {
      setTally(previous => tallyAnswer(previous, correct))
      if (correct && current) {
        setAnchored(previous => withAnchored(previous, stepKey(current)))
      }
      if (!correct && current) {
        requeue(current, MISS_RETURNS_AFTER)
      }
    },
    [current, requeue]
  )

  const shown = useCallback(() => {
    if (current) {
      requeue(current, SHOWN_RETURNS_AFTER)
    }
  }, [current, requeue])

  // "I was right": the miss counts as right, so the card is anchored.
  const override = useCallback(() => {
    setTally(tallyOverride)
    if (current) {
      setAnchored(previous => withAnchored(previous, stepKey(current)))
    }
  }, [current])

  const showSummary = (final: PracticeTally, byTimer = false, round?: { size: number }) =>
    setSummary(
      practiceSummary(
        final,
        Date.now() - startedAt,
        byTimer ? { minutes: sessionMinutes } : undefined,
        round
      )
    )
  const wrapUp = (final: PracticeTally) => showSummary(final, true)
  const endRound = (final: PracticeTally) =>
    size === undefined ? showSummary(final) : showSummary(final, false, { size })

  /** The next card, or the summary when the round or the time is over. */
  const goOn = async (final: PracticeTally) => {
    if (roundDone) {
      endRound(final)
      return
    }
    if (timer.up) {
      wrapUp(final)
      return
    }
    if (!(await advance()) && size !== undefined) {
      endRound(final)
    }
  }

  // Check yourself: the grade counts at once and the next card follows. Practice sends nothing
  // to the server, so Undo only has to put the tally and the queue back.
  const gradeCheck = (recalled: boolean) => {
    if (!current) {
      return
    }
    setUndoPoint({
      label: recalled ? 'Got it' : 'Not yet',
      card: current,
      tally,
      anchored,
      requeued: !recalled,
    })
    setReturned(false)
    answered(recalled)
    const final = tallyAnswer(tally, recalled)
    const finishesRound =
      recalled && size !== undefined && withAnchored(anchored, stepKey(current)).size >= size
    if (finishesRound) {
      endRound(final)
    } else {
      goOn(final)
    }
  }

  const undoLast = () => {
    if (!undoPoint) {
      return
    }
    setTally(undoPoint.tally)
    setAnchored(undoPoint.anchored)
    returnTo(undoPoint.card, undoPoint.requeued)
    setUndoPoint(null)
    setReturned(true)
  }
  useShortcut(SHORTCUTS.undo, undoLast, undoPoint !== null && !summary && !timer.paused)

  const finish = () => {
    if (tally.answered === 0) {
      onStop()
      return
    }
    showSummary(tally, timer.up)
  }

  if (summary) {
    return (
      <SessionColumn>
        <PracticeSummary summary={summary} onDone={onStop} onMore={onMore} />
      </SessionColumn>
    )
  }

  if (!current) {
    return <LoadingView label="Warming up…" />
  }

  // Each card asks one question: its meaning, its reading, or "do you know it" when there is
  // nothing to type.
  const nothingToType = current.question_type === 'self-grade'
  const checkFlow = answerMode === 'check' || nothingToType
  const question = QUESTIONS[current.question_type]

  return (
    <SessionColumn>
      <Tally
        right={tally.correct}
        notYet={tally.notYet}
        run={tally.run}
        count={size === undefined ? tally.answered : { done: anchored.size, total: size }}
        clock={
          timer.on
            ? {
                seconds: timer.seconds,
                state: timer.state,
                onToggle: timer.up ? undefined : timer.toggle,
              }
            : undefined
        }
      />
      {size !== undefined && <RoundBar done={anchored.size} total={size} />}
      {timer.up && <TimesUpNotice />}
      <Pausable paused={timer.paused}>
        {checkFlow ? (
          <CheckCard
            key={turn}
            item={current}
            variant={question.variant}
            prompt={question.prompt}
            language={language}
            autoplay={autoplay}
            startRevealed={returned}
            onGrade={gradeCheck}
          />
        ) : (
          <PracticeCard
            key={turn}
            item={current}
            language={language}
            autoplay={autoplay}
            markCorrect={markCorrect}
            onAnswered={answered}
            onShown={shown}
            onOverride={override}
            endsRound={roundDone}
            onNext={() => {
              setReturned(false)
              goOn(tally)
            }}
          />
        )}
      </Pausable>
      {timer.paused && <PausedPanel onResume={timer.resume} />}
      <SessionFooter undo={<UndoButton last={undoPoint?.label ?? null} onUndo={undoLast} />}>
        <Button variant="quiet" onClick={finish}>
          Finish practice
        </Button>
      </SessionFooter>
    </SessionColumn>
  )
}
