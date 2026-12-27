import { useCallback, useEffect, useRef, useState } from 'react'
import { isRecalled, ratingForTyped } from '@shared/domain'
import type { Rating } from '@shared/fsrs7'
import { useAutoFinish } from '../hooks/useAutoFinish'
import { useSessionTimer } from '../hooks/useSessionTimer'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS } from '../shortcuts'
import { store } from '../store'
import { formatAccuracy, formatClock, itemNounHeading } from '../format'
import { RATING_LABELS } from '../ratings'
import type { RatingCount } from '../ratings'
import { answerWord, returnMissed, startWords, wordSegments } from '../session'
import type { WordState } from '../session'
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
  FinishButton,
  Pausable,
  PausedPanel,
  SessionBar,
  SessionColumn,
  SessionFooter,
  TimerPill,
  TimesUpNotice,
  UndoButton,
} from './study'
import type { AnswerMode, ReviewCard as ReviewCardType } from '@shared/types'

/**
 * `reviewLimit` undefined takes every due memory; `retention` is the learner's own target for the
 * deck, if they set one; `onMore` offers another review.
 */
interface ReviewSessionProps {
  dataset: string
  language: string
  unit?: string
  answerMode: AnswerMode
  sessionMinutes: SessionMinutes
  reviewLimit: number | undefined
  retention: number | undefined
  autoplay: boolean
  markCorrect: boolean
  ratingButtons: RatingCount
  onDone: () => void
  onMore: () => void
}

/**
 * Session counters. `grew` counts words whose first answer pushed their next review further away.
 */
interface SessionStats {
  answers: number
  correct: number
  notYet: number
  reviewed: Set<number>
  grew: Set<number>
  reefWords: Set<number>
}

function emptyStats(): SessionStats {
  return {
    answers: 0,
    correct: 0,
    notYet: 0,
    reviewed: new Set(),
    grew: new Set(),
    reefWords: new Set(),
  }
}

function cloneStats(stats: SessionStats): SessionStats {
  return {
    ...stats,
    reviewed: new Set(stats.reviewed),
    grew: new Set(stats.grew),
    reefWords: new Set(stats.reefWords),
  }
}

/** A rating from Check yourself, held back so Undo can take it back before anything is sent. */
interface HeldRating {
  card: ReviewCardType
  rating: Rating
}

interface UndoPoint {
  label: string
  card: ReviewCardType
  queue: ReviewCardType[]
  index: number
  words: Map<number, WordState>
  stats: SessionStats
}

interface DueCounts {
  now: number
  tomorrow: number
}

/** The held rating of the last card, while it is still on screen and can be undone. */
function lastCardRating(
  shortcutsActive: boolean,
  isLastCard: boolean,
  undoPoint: UndoPoint | null,
  index: number,
  current: ReviewCardType | undefined
): UndoPoint | null {
  if (!shortcutsActive || !isLastCard || undoPoint === null) {
    return null
  }
  if (undoPoint.index !== index || undoPoint.card !== current) {
    return null
  }
  return undoPoint
}

const NO_DUE: DueCounts = { now: 0, tomorrow: 0 }

/** The words due now and the words due within a day: what a review that stopped short left behind. */
async function dueCounts(dataset: string): Promise<DueCounts> {
  try {
    const { datasets } = await store.getDatasets()
    const deck = datasets.find(entry => entry.id === dataset)
    return { now: deck?.due ?? 0, tomorrow: deck?.dueTomorrow ?? 0 }
  } catch {
    return NO_DUE
  }
}

function reviewSummary(
  stats: SessionStats,
  elapsedMs: number,
  timeUp?: { minutes: SessionMinutes; total: number },
  due: DueCounts = NO_DUE
): ReviewSummaryData {
  return {
    reviewed: stats.reviewed.size,
    grew: stats.grew.size,
    right: stats.correct,
    notYet: stats.notYet,
    accuracy: formatAccuracy(stats.correct, stats.answers),
    reefWords: stats.reefWords.size,
    // A timed-out session ran the whole timer, whatever the pauses and the finished card added.
    time: formatClock(timeUp ? timeUp.minutes * 60 : elapsedMs / 1000),
    timeUp,
    moreDue: due.now,
    dueTomorrow: due.tomorrow,
  }
}

/** Review due memories, bring misses back after a few cards, then show the review overview. */
export default function ReviewSession({
  dataset,
  language,
  unit,
  answerMode,
  sessionMinutes,
  reviewLimit,
  retention,
  autoplay,
  markCorrect,
  ratingButtons,
  onDone,
  onMore,
}: ReviewSessionProps) {
  // Read once, so changing a setting mid-review only affects the next one.
  const [limit] = useState(reviewLimit)
  const [target] = useState(retention)
  const [queue, setQueue] = useState<ReviewCardType[]>([])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [finishing, setFinishing] = useState(false)
  const [summary, setSummary] = useState<ReviewSummaryData | null>(null)
  const doneRef = useRef(false)
  const [words, setWords] = useState<Map<number, WordState>>(new Map())
  const reviewCardRef = useRef<ReviewCardHandle>(null)
  const statsRef = useRef<SessionStats>(emptyStats())
  const pendingRef = useRef<Promise<unknown>[]>([])
  const startedAtRef = useRef(0)
  /** The words due when the review started, for "8 of 14 words reviewed". */
  const dueWordsRef = useRef(0)
  /** Words whose first answer has been sent, so a returned memory does not count twice. */
  const countedRef = useRef(new Set<number>())
  /** The last answer was a miss, so its card is on its way back and cards are still left. */
  const missedRef = useRef(false)
  const heldRef = useRef<HeldRating | null>(null)
  const [undoPoint, setUndoPoint] = useState<UndoPoint | null>(null)
  /** Changes with every Undo, so the card that comes back starts over, already turned. */
  const [returns, setReturns] = useState(0)
  const [returned, setReturned] = useState(false)

  // Send one rating. The answer says whether the word got stronger or joined the reef, and what
  // each rating would schedule next, which a missed card that comes back needs.
  const send = useCallback(
    async (card: ReviewCardType, rating: Rating, input = '') => {
      try {
        const response = await store.rate(card.id, {
          rating,
          question_type: card.question_type,
          input,
          retention: target,
        })
        const stats = statsRef.current
        if (!countedRef.current.has(card.id)) {
          countedRef.current.add(card.id)
          if (response.grew) {
            stats.grew.add(card.id)
          }
        }
        if (response.reef) {
          stats.reefWords.add(card.id)
        }
        if (!isRecalled(rating)) {
          setQueue(current =>
            current.map(entry =>
              entry.id === card.id && entry.question_type === card.question_type
                ? { ...entry, next: response.next }
                : entry
            )
          )
        }
      } catch {
        // Ignore scheduling errors; the session can still finish.
      }
    },
    [target]
  )

  const schedule = useCallback(
    (card: ReviewCardType, rating: Rating, input?: string) => {
      pendingRef.current.push(send(card, rating, input))
    },
    [send]
  )

  // Send the held rating. Runs before the next rating, at the end of the session and when the
  // person leaves, so a rating is only ever sent once it can no longer be undone. Leaving the page
  // is best effort: a tab close can outrun the request.
  const sendHeld = useCallback(() => {
    const held = heldRef.current
    if (!held) {
      return
    }
    heldRef.current = null
    schedule(held.card, held.rating)
  }, [schedule])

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

      const due = await dueCounts(dataset)
      setSummary(
        reviewSummary(
          statsRef.current,
          Date.now() - startedAtRef.current,
          byTimer ? { minutes: sessionMinutes, total: dueWordsRef.current } : undefined,
          { now: byTimer ? 0 : due.now, tomorrow: due.tomorrow }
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
      setWords(new Map())
      countedRef.current = new Set()
      statsRef.current = emptyStats()
      pendingRef.current = []

      try {
        const { due } = await store.startReview(dataset, { limit, retention: target })
        if (cancelled) {
          return
        }
        if (!due.length) {
          onDone()
          return
        }
        const cards = shuffle(due)
        const started = startWords(cards)
        dueWordsRef.current = started.size
        setWords(started)
        startedAtRef.current = Date.now()
        setQueue(cards)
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
  }, [dataset, onDone, limit, target])

  const current = queue[index]
  const isLastCard = current !== undefined && index === queue.length - 1

  const next = useCallback(() => setIndex(position => position + 1), [])

  // Count an answer: the word, the stats, and a miss brings the card back after a few others.
  const applyAnswer = useCallback(
    (card: ReviewCardType, rating: Rating) => {
      const recalled = isRecalled(rating)
      setWords(previous => answerWord(previous, card.id, recalled))
      missedRef.current = !recalled
      const stats = statsRef.current
      stats.reviewed.add(card.id)
      stats.answers += 1
      if (recalled) {
        stats.correct += 1
        return
      }
      stats.notYet += 1
      setQueue(previous => returnMissed(previous, index, card))
    },
    [index]
  )

  // A typed answer counts when you continue, and is sent at once: right is Got it, wrong is Not yet.
  const handleAnswered = useCallback(
    (correct: boolean) => {
      if (!current) {
        return
      }
      const rating = ratingForTyped(correct)
      applyAnswer(current, rating)
      schedule(current, rating)
    },
    [applyAnswer, current, schedule]
  )

  // Check yourself: the rating counts at once and the next card follows, but nothing is sent
  // until the next rating, so Undo can still take it back.
  const rateCheck = (rating: Rating) => {
    if (!current) {
      return
    }
    sendHeld()
    const point: UndoPoint = {
      label: RATING_LABELS[rating],
      card: current,
      queue,
      index,
      words,
      stats: cloneStats(statsRef.current),
    }
    applyAnswer(current, rating)
    heldRef.current = { card: current, rating }
    setUndoPoint(point)
    setReturned(false)
    if (timer.up) {
      wrapUp()
      return
    }
    // On the last card, stay on it instead of auto-finishing, so Undo can still take the rating back.
    if (!isRecalled(rating) || !isLastCard) {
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
    setWords(undoPoint.words)
    statsRef.current = undoPoint.stats
    setUndoPoint(null)
    setReturned(true)
    setReturns(count => count + 1)
  }
  const shortcutsActive = !loading && !summary && !finishing && !timer.paused
  useShortcut(SHORTCUTS.undo, undoLast, shortcutsActive && undoPoint !== null)

  const finishReviewEarly = useCallback(() => {
    reviewCardRef.current?.commit()
    if (statsRef.current.answers === 0) {
      onDone()
      return
    }
    finish(timer.up)
  }, [finish, onDone, timer.up])

  // On the last check-yourself card the rating stays on screen so it can still be undone. The
  // review then finishes by itself after a few seconds; Enter does it at once.
  const lastRating = lastCardRating(shortcutsActive, isLastCard, undoPoint, index, current)
  useShortcut(SHORTCUTS.next, finishReviewEarly, lastRating !== null)
  const autoFinishing = useAutoFinish(lastRating, finishReviewEarly)

  useEffect(() => {
    if (loading || queue.length === 0 || index < queue.length) {
      return
    }
    finish()
  }, [index, queue.length, loading, finish])

  if (summary) {
    return (
      <SessionColumn>
        <ReviewSummary summary={summary} unit={unit} onDone={onDone} onMore={onMore} />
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
        segments={wordSegments(words, current.id)}
        label={`${itemNounHeading(unit)} this session`}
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
            key={`${current.id}:${current.question_type}:${index}:${returns}`}
            item={current}
            variant={question.variant}
            prompt={question.prompt}
            language={language}
            autoplay={autoplay && current.question_type === 'reading'}
            startRevealed={returned}
            next={current.next}
            ratingButtons={ratingButtons}
            onRate={rateCheck}
          />
        ) : (
          <ReviewCard
            ref={reviewCardRef}
            key={`${current.id}:${current.question_type}`}
            item={current}
            language={language}
            pips={null}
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
        <FinishButton counting={autoFinishing} onClick={finishReviewEarly} />
      </SessionFooter>
    </SessionColumn>
  )
}
