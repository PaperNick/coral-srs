import { useCallback, useState } from 'react'
import { usePracticeQueue } from '../hooks/usePracticeQueue'
import { useSessionTimer } from '../hooks/useSessionTimer'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS } from '../shortcuts'
import { emptyTally, practiceSummary, tallyAnswer, tallyOverride } from '../practice'
import type { PracticeSummaryData, PracticeTally } from '../practice'
import type { SessionMinutes } from '../timer'
import { CheckCard } from './CheckCard'
import LoadingView from './LoadingView'
import PracticeCard from './PracticeCard'
import { PracticeSummary } from './PracticeSummary'
import { QUESTIONS } from './questions'
import {
  Pausable,
  PausedPanel,
  SessionColumn,
  SessionFooter,
  Tally,
  TimesUpNotice,
  UndoButton,
} from './study'
import { Button } from './ui'
import type { AnswerMode, Card } from '@shared/types'

/** How many cards later a miss, or a card shown without a score, comes back. */
const MISS_RETURNS_AFTER = 4
const SHOWN_RETURNS_AFTER = 2

interface PracticeProps {
  dataset: string
  /** Language tag of the deck, for the word's font and direction. */
  language: string
  /** How the deck is answered. Cards with nothing to type are always checked yourself. */
  answerMode: AnswerMode
  /** The session timer, in minutes; 0 is off. */
  sessionMinutes: SessionMinutes
  autoplay: boolean
  markCorrect: boolean
  onStop: () => void
  /** Another block of the same length, offered after a time's up. */
  onMore: () => void
}

interface UndoPoint {
  label: string
  card: Card
  tally: PracticeTally
  /** The grade was a miss, so the card was sent round again; Undo takes that copy out. */
  requeued: boolean
}

/** Endless practice: cards keep coming until you finish. */
export default function Practice({
  dataset,
  language,
  answerMode,
  sessionMinutes,
  autoplay,
  markCorrect,
  onStop,
  onMore,
}: PracticeProps) {
  const [tally, setTally] = useState(emptyTally)
  const [summary, setSummary] = useState<PracticeSummaryData | null>(null)
  const { current, turn, startedAt, advance, requeue, returnTo } = usePracticeQueue(dataset, onStop)
  const [undoPoint, setUndoPoint] = useState<UndoPoint | null>(null)
  /** The card on screen came back from Undo: it starts already turned to its answer. */
  const [returned, setReturned] = useState(false)
  const timer = useSessionTimer(sessionMinutes, current !== null && !summary)

  const answered = useCallback(
    (correct: boolean) => {
      setTally(previous => tallyAnswer(previous, correct))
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

  const override = useCallback(() => setTally(tallyOverride), [])

  const showSummary = (final: PracticeTally, byTimer = false) =>
    setSummary(
      practiceSummary(
        final,
        Date.now() - startedAt,
        byTimer ? { minutes: sessionMinutes } : undefined
      )
    )
  const wrapUp = (final: PracticeTally) => showSummary(final, true)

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
      requeued: !recalled,
    })
    setReturned(false)
    answered(recalled)
    if (timer.up) {
      wrapUp(tallyAnswer(tally, recalled))
      return
    }
    advance()
  }

  const undoLast = () => {
    if (!undoPoint) {
      return
    }
    setTally(undoPoint.tally)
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

  const nothingToType = current.readings.length === 0
  const checkFlow = answerMode === 'check' || nothingToType
  const question = QUESTIONS[nothingToType ? 'self-grade' : 'reading']

  return (
    <SessionColumn>
      <Tally
        right={tally.correct}
        notYet={tally.wrong}
        run={tally.run}
        count={tally.answered}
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
            onNext={() => {
              setReturned(false)
              if (timer.up) {
                wrapUp(tally)
              } else {
                advance()
              }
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
