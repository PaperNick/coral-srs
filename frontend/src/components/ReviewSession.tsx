import { useCallback, useEffect, useRef, useState } from 'react'
import { useSessionTimer } from '../hooks/useSessionTimer'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS } from '../shortcuts'
import { store } from '../store'
import { formatAccuracy, formatClock } from '../format'
import {
  buildProgress,
  expandSteps,
  isPassed,
  recordAnswer,
  wordPips,
  wordSegments,
} from '../session'
import type { ItemProgress } from '../session'
import { shuffle } from '../shuffle'
import type { SessionMinutes } from '../timer'
import LoadingView from './LoadingView'
import { CheckCard } from './CheckCard'
import { QUESTIONS } from './questions'
import ReviewCard from './ReviewCard'
import type { ReviewCardHandle } from './ReviewCard'
import { ReviewSummary } from './ReviewSummary'
import type { ReviewSummaryData } from './ReviewSummary'
import {
  Pausable,
  PausedPanel,
  SessionBar,
  SessionColumn,
  SessionFooter,
  TimerPill,
  TimesUpNotice,
  UndoButton,
} from './study'
import { Button } from './ui'
import type { AnswerMode, QuestionType, ReviewCard as ReviewCardType } from '@shared/types'

/**
 * `reviewLimit` undefined takes every due item; `onMore` offers another review.
 */
interface ReviewSessionProps {
  dataset: string
  language: string
  answerMode: AnswerMode
  sessionMinutes: SessionMinutes
  reviewLimit: number | undefined
  autoplay: boolean
  markCorrect: boolean
  onDone: () => void
  onMore: () => void
}

interface SessionStats {
  answers: number
  correct: number
  notYet: number
  reviewed: Set<number>
  movedUp: Set<number>
  reefWords: Set<number>
}

function emptyStats(): SessionStats {
  return {
    answers: 0,
    correct: 0,
    notYet: 0,
    reviewed: new Set(),
    movedUp: new Set(),
    reefWords: new Set(),
  }
}

function cloneStats(stats: SessionStats): SessionStats {
  return {
    ...stats,
    reviewed: new Set(stats.reviewed),
    movedUp: new Set(stats.movedUp),
    reefWords: new Set(stats.reefWords),
  }
}

/** A grade from Check yourself, held back so Undo can take it back before anything is sent. */
interface HeldGrade {
  itemId: number
  type: QuestionType
  recalled: boolean
  schedule: boolean | null
}

interface UndoPoint {
  label: string
  queue: ReviewCardType[]
  index: number
  progress: Map<number, ItemProgress>
  stats: SessionStats
}

/** How many items of the deck are due right now: what a review that stopped short left behind. */
async function dueNow(dataset: string): Promise<number> {
  try {
    const { datasets } = await store.getDatasets()
    return datasets.find(deck => deck.id === dataset)?.due ?? 0
  } catch {
    return 0
  }
}

function reviewSummary(
  stats: SessionStats,
  elapsedMs: number,
  timeUp?: { minutes: SessionMinutes; total: number },
  moreDue = 0
): ReviewSummaryData {
  return {
    reviewed: stats.reviewed.size,
    movedUp: stats.movedUp.size,
    right: stats.correct,
    notYet: stats.notYet,
    accuracy: formatAccuracy(stats.correct, stats.answers),
    reefWords: stats.reefWords.size,
    // A timed-out session ran the whole timer, whatever the pauses and the finished card added.
    time: formatClock(timeUp ? timeUp.minutes * 60 : elapsedMs / 1000),
    timeUp,
    moreDue,
  }
}

/** Review due items, re-queue misses, then show the review overview. */
export default function ReviewSession({
  dataset,
  language,
  answerMode,
  sessionMinutes,
  reviewLimit,
  autoplay,
  markCorrect,
  onDone,
  onMore,
}: ReviewSessionProps) {
  // Read once, so changing the setting mid-review only affects the next one.
  const [limit] = useState(reviewLimit)
  const [queue, setQueue] = useState<ReviewCardType[]>([])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [finishing, setFinishing] = useState(false)
  const [summary, setSummary] = useState<ReviewSummaryData | null>(null)
  const doneRef = useRef(false)
  const [progress, setProgress] = useState<Map<number, ItemProgress>>(new Map())
  const reviewCardRef = useRef<ReviewCardHandle>(null)
  const statsRef = useRef<SessionStats>(emptyStats())
  const pendingRef = useRef<Promise<unknown>[]>([])
  const startedAtRef = useRef(0)
  /** The words due when the review started, for "8 of 14 words reviewed". */
  const dueWordsRef = useRef(0)
  /** The last answer was a miss, so its card is on its way back and cards are still left. */
  const missedRef = useRef(false)
  const heldRef = useRef<HeldGrade | null>(null)
  const [undoPoint, setUndoPoint] = useState<UndoPoint | null>(null)
  /** Changes with every Undo, so the card that comes back starts over, already turned. */
  const [returns, setReturns] = useState(0)
  const [returned, setReturned] = useState(false)

  const scheduleNow = useCallback(async (itemId: number, correct: boolean) => {
    try {
      const response = await store.reviewSchedule(itemId, correct)
      if (response.item.reef) {
        statsRef.current.reefWords.add(itemId)
      }
    } catch {
      // Ignore scheduling errors; the session can still finish.
    }
  }, [])

  // Send the held grade: log it, then schedule. Runs before the next grade, at the end of the
  // session and when the person leaves, so a grade is only ever sent once it can no longer be undone.
  // Leaving the page is best effort: a tab close can outrun the request.
  const sendHeld = useCallback(() => {
    const held = heldRef.current
    if (!held) {
      return
    }
    heldRef.current = null
    pendingRef.current.push(
      (async () => {
        try {
          await store.reviewAnswer(held.itemId, '', held.type, held.recalled)
        } catch {
          // Ignore logging errors; the session can still finish.
        }
        if (held.schedule !== null) {
          await scheduleNow(held.itemId, held.schedule)
        }
      })()
    )
  }, [scheduleNow])

  useEffect(() => {
    window.addEventListener('pagehide', sendHeld)
    return () => {
      window.removeEventListener('pagehide', sendHeld)
      sendHeld()
    }
  }, [sendHeld])

  const timer = useSessionTimer(sessionMinutes, !loading && !finishing && !summary)

  const finish = useCallback(
    async (byTimer = false) => {
      if (doneRef.current) {
        return
      }
      doneRef.current = true
      setFinishing(true)
      sendHeld()

      // Wait for pending schedule calls so reef word counts are accurate.
      await Promise.allSettled(pendingRef.current)

      const moreDue = byTimer ? 0 : await dueNow(dataset)
      setSummary(
        reviewSummary(
          statsRef.current,
          Date.now() - startedAtRef.current,
          byTimer ? { minutes: sessionMinutes, total: dueWordsRef.current } : undefined,
          moreDue
        )
      )
      setFinishing(false)
    },
    [dataset, sendHeld, sessionMinutes]
  )

  // Time is up and the card is done: wrap up. If the review would have gone on, it is the
  // time's up ending; if that was the last card anyway, the normal summary shows.
  const wrapUp = () => finish(index + 1 < queue.length || missedRef.current)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      doneRef.current = false
      setProgress(new Map())
      statsRef.current = emptyStats()
      pendingRef.current = []

      try {
        const { due } = await store.startReview(dataset, limit)
        if (cancelled) {
          return
        }
        if (!due.length) {
          onDone()
          return
        }
        const steps = shuffle(expandSteps(due))
        const words = buildProgress(steps)
        dueWordsRef.current = words.size
        setProgress(words)
        startedAtRef.current = Date.now()
        setQueue(steps)
        setIndex(0)
      } catch {
        if (!cancelled) {
          onDone()
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [dataset, onDone, limit])

  const current = queue[index]

  const next = useCallback(() => setIndex(current => current + 1), [])

  const schedule = useCallback(
    (itemId: number, correct: boolean) => {
      pendingRef.current.push(scheduleNow(itemId, correct))
    },
    [scheduleNow]
  )

  // Count an answer: the word's progress, the stats, and a miss re-queues the card. Returns the
  // schedule it leads to (a miss drops the word, a pass moves it up), or null if none yet.
  const applyAnswer = useCallback(
    (correct: boolean): boolean | null => {
      if (!current) {
        return null
      }
      const wordProgress = progress.get(current.id)
      if (!wordProgress) {
        return null
      }
      const updated = recordAnswer(wordProgress, current.question_type, correct)
      setProgress(previous => new Map(previous).set(current.id, updated))

      missedRef.current = !correct
      const stats = statsRef.current
      stats.reviewed.add(current.id)
      stats.answers += 1
      if (!correct) {
        stats.notYet += 1
        setQueue(q => [...q, current])
        return false
      }
      stats.correct += 1
      if (isPassed(updated)) {
        stats.movedUp.add(current.id)
        return true
      }
      return null
    },
    [current, progress]
  )

  // A typed answer counts when you continue, and is sent at once.
  const handleAnswered = useCallback(
    (correct: boolean) => {
      if (!current) {
        return
      }
      const scheduleOutcome = applyAnswer(correct)
      if (scheduleOutcome !== null) {
        schedule(current.id, scheduleOutcome)
      }
    },
    [applyAnswer, current, schedule]
  )

  // Check yourself: the grade counts at once and the next card follows, but nothing is sent
  // until the next grade, so Undo can still take it back.
  const gradeCheck = (recalled: boolean) => {
    if (!current) {
      return
    }
    sendHeld()
    const point: UndoPoint = {
      label: recalled ? 'Got it' : 'Not yet',
      queue,
      index,
      progress,
      stats: cloneStats(statsRef.current),
    }
    const outcome = applyAnswer(recalled)
    heldRef.current = {
      itemId: current.id,
      type: current.question_type,
      recalled,
      schedule: outcome,
    }
    setUndoPoint(point)
    setReturned(false)
    if (timer.up) {
      wrapUp()
      return
    }
    // On the last card, stay on it instead of auto-finishing, so Undo can still take the grade back.
    if (!recalled || index + 1 < queue.length) {
      setIndex(index + 1)
    }
  }

  const undoLast = () => {
    if (!undoPoint) {
      return
    }
    heldRef.current = null
    setQueue(undoPoint.queue)
    setIndex(undoPoint.index)
    setProgress(undoPoint.progress)
    statsRef.current = undoPoint.stats
    setUndoPoint(null)
    setReturned(true)
    setReturns(count => count + 1)
  }
  useShortcut(
    SHORTCUTS.undo,
    undoLast,
    undoPoint !== null && !summary && !finishing && !timer.paused
  )

  const finishReviewEarly = useCallback(() => {
    reviewCardRef.current?.commit()
    if (statsRef.current.answers === 0) {
      onDone()
      return
    }
    finish(timer.up)
  }, [finish, onDone, timer.up])

  useEffect(() => {
    if (loading || queue.length === 0 || index < queue.length) {
      return
    }
    finish()
  }, [index, queue.length, loading, finish])

  if (summary) {
    return (
      <SessionColumn>
        <ReviewSummary summary={summary} onDone={onDone} onMore={onMore} />
      </SessionColumn>
    )
  }

  if (loading) {
    return <LoadingView label="Preparing review…" />
  }

  if (finishing || !current) {
    return <LoadingView label="Wrapping up…" />
  }

  const question = QUESTIONS[current.question_type]
  const checkFlow = answerMode === 'check' || current.question_type === 'self-grade'

  return (
    <SessionColumn>
      <SessionBar
        segments={wordSegments(progress, current.id)}
        label="Words this session"
        current={index + 1}
        total={queue.length}
        timer={
          timer.on && (
            <TimerPill
              seconds={timer.seconds}
              state={timer.state}
              onToggle={timer.up ? undefined : timer.toggle}
            />
          )
        }
      />
      {timer.up && <TimesUpNotice />}
      <Pausable paused={timer.paused}>
        {checkFlow ? (
          <CheckCard
            key={`${current.id}:${current.question_type}:${returns}`}
            item={current}
            variant={question.variant}
            prompt={question.prompt}
            language={language}
            pips={wordPips(progress.get(current.id), current.question_type)}
            autoplay={autoplay && current.question_type === 'reading'}
            startRevealed={returned}
            onGrade={gradeCheck}
          />
        ) : (
          <ReviewCard
            ref={reviewCardRef}
            key={`${current.id}:${current.question_type}`}
            item={current}
            language={language}
            pips={wordPips(progress.get(current.id), current.question_type)}
            autoplay={autoplay}
            markCorrect={markCorrect}
            onAnswered={handleAnswered}
            onNext={() => {
              setReturned(false)
              if (timer.up) {
                wrapUp()
              } else {
                next()
              }
            }}
          />
        )}
      </Pausable>
      {timer.paused && <PausedPanel onResume={timer.resume} />}
      <SessionFooter undo={<UndoButton last={undoPoint?.label ?? null} onUndo={undoLast} />}>
        <Button variant="quiet" onClick={finishReviewEarly}>
          Finish review
        </Button>
      </SessionFooter>
    </SessionColumn>
  )
}
