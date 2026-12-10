import { useCallback, useEffect, useRef, useState } from 'react'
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
import LoadingView from './LoadingView'
import ReviewCard from './ReviewCard'
import type { ReviewCardHandle } from './ReviewCard'
import { ReviewSummary } from './ReviewSummary'
import type { ReviewSummaryData } from './ReviewSummary'
import { SessionBar, SessionColumn, SessionFooter } from './study'
import { Button } from './ui'
import type { ReviewCard as ReviewCardType } from '@shared/types'

interface ReviewSessionProps {
  dataset: string
  /** Language tag of the deck, for the word's font and direction. */
  language: string
  autoplay: boolean
  markCorrect: boolean
  onDone: () => void
}

interface SessionStats {
  answers: number
  correct: number
  wrong: number
  reviewed: Set<number>
  movedUp: Set<number>
  reefWords: Set<number>
}

function emptyStats(): SessionStats {
  return {
    answers: 0,
    correct: 0,
    wrong: 0,
    reviewed: new Set(),
    movedUp: new Set(),
    reefWords: new Set(),
  }
}

function reviewSummary(stats: SessionStats, elapsedMs: number): ReviewSummaryData {
  return {
    reviewed: stats.reviewed.size,
    movedUp: stats.movedUp.size,
    right: stats.correct,
    notYet: stats.wrong,
    accuracy: formatAccuracy(stats.correct, stats.answers),
    reefWords: stats.reefWords.size,
    time: formatClock(elapsedMs / 1000),
  }
}

/** Review due items, re-queue misses, then show the review overview. */
export default function ReviewSession({
  dataset,
  language,
  autoplay,
  markCorrect,
  onDone,
}: ReviewSessionProps) {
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

  const finish = useCallback(async () => {
    if (doneRef.current) {
      return
    }
    doneRef.current = true
    setFinishing(true)

    // Wait for pending schedule calls so reef word counts are accurate.
    await Promise.allSettled(pendingRef.current)

    setSummary(reviewSummary(statsRef.current, Date.now() - startedAtRef.current))
    setFinishing(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      doneRef.current = false
      setProgress(new Map())
      statsRef.current = emptyStats()
      pendingRef.current = []

      try {
        const { due } = await store.startReview(dataset)
        if (cancelled) {
          return
        }
        if (!due.length) {
          onDone()
          return
        }
        const steps = shuffle(expandSteps(due))
        setProgress(buildProgress(steps))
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
  }, [dataset, onDone])

  const current = queue[index]

  const next = useCallback(() => setIndex(current => current + 1), [])

  // Apply the SRS schedule and record reef words.
  const schedule = useCallback((itemId: number, correct: boolean) => {
    const pending = (async () => {
      try {
        const response = await store.reviewSchedule(itemId, correct)
        if (response.item.burned) {
          statsRef.current.reefWords.add(itemId)
        }
      } catch {
        // Ignore scheduling errors; the session can still finish.
      }
    })()
    pendingRef.current.push(pending)
  }, [])

  // A word passes once all its required types are right without a miss. A miss
  // re-queues the card.
  const handleAnswered = useCallback(
    (correct: boolean) => {
      if (!current) {
        return
      }
      const wordProgress = progress.get(current.id)
      if (!wordProgress) {
        return
      }
      const updated = recordAnswer(wordProgress, current.question_type, correct)
      setProgress(previous => new Map(previous).set(current.id, updated))

      const stats = statsRef.current
      stats.reviewed.add(current.id)
      stats.answers += 1
      if (!correct) {
        stats.wrong += 1
        schedule(current.id, false)
        setQueue(q => [...q, current])
        return
      }
      stats.correct += 1
      if (isPassed(updated)) {
        stats.movedUp.add(current.id)
        schedule(current.id, true)
      }
    },
    [current, progress, schedule]
  )

  const finishReviewEarly = useCallback(() => {
    reviewCardRef.current?.commit()
    if (statsRef.current.answers === 0) {
      onDone()
      return
    }
    finish()
  }, [finish, onDone])

  useEffect(() => {
    if (loading || queue.length === 0 || index < queue.length) {
      return
    }
    finish()
  }, [index, queue.length, loading, finish])

  if (summary) {
    return (
      <SessionColumn>
        <ReviewSummary summary={summary} onDone={onDone} />
      </SessionColumn>
    )
  }

  if (loading) {
    return <LoadingView label="Preparing review…" />
  }

  if (finishing || !current) {
    return <LoadingView label="Wrapping up…" />
  }

  return (
    <SessionColumn>
      <SessionBar
        segments={wordSegments(progress, current.id)}
        label="Words this session"
        current={index + 1}
        total={queue.length}
      />
      <ReviewCard
        ref={reviewCardRef}
        key={current.id + ':' + current.question_type}
        item={current}
        language={language}
        pips={wordPips(progress.get(current.id), current.question_type)}
        autoplay={autoplay}
        markCorrect={markCorrect}
        onAnswered={handleAnswered}
        onNext={next}
      />
      <SessionFooter>
        <Button variant="quiet" onClick={finishReviewEarly}>
          Finish review
        </Button>
      </SessionFooter>
    </SessionColumn>
  )
}
