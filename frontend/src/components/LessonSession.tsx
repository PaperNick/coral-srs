import { useCallback, useEffect, useRef, useState } from 'react'
import { store } from '../store'
import { formatClock, itemNounHeading } from '../format'
import { expandSteps, lessonSegments } from '../session'
import LessonCard from './LessonCard'
import LoadingView from './LoadingView'
import { LessonSummary } from './LessonSummary'
import type { LessonSummaryData } from './LessonSummary'
import { SessionBar, SessionColumn, SessionFooter, SessionNote } from './study'
import { Button, Pippy } from './ui'
import type { LessonStep as ReviewCardType } from '@shared/types'

interface LessonSessionProps {
  dataset: string
  language: string
  unit?: string
  autoplay: boolean
  onDone: () => void
  onReview: () => void
}

/** Teach new items one step at a time, then show the lesson overview. */
export default function LessonSession({
  dataset,
  language,
  unit,
  autoplay,
  onDone,
  onReview,
}: LessonSessionProps) {
  const [queue, setQueue] = useState<ReviewCardType[]>([])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [finishing, setFinishing] = useState(false)
  const [summary, setSummary] = useState<LessonSummaryData | null>(null)
  const [revealed, setRevealed] = useState(false)
  const doneRef = useRef(false)
  const startedAtRef = useRef(0)

  const finish = useCallback(
    async (lessonIds: number[], steps: number) => {
      if (doneRef.current) {
        return
      }
      doneRef.current = true
      setFinishing(true)

      let learned = lessonIds.length
      const result = await store.completeLesson(dataset, lessonIds).catch(() => null)
      if (result) {
        learned = result.learned
      }

      setSummary({ learned, steps, time: formatClock((Date.now() - startedAtRef.current) / 1000) })
      setFinishing(false)
    },
    [dataset]
  )

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setSummary(null)
      setRevealed(false)
      doneRef.current = false

      try {
        const { items } = await store.startLesson(dataset)
        if (cancelled) {
          return
        }
        if (!items.length) {
          onDone()
          return
        }
        startedAtRef.current = Date.now()
        setQueue(expandSteps(items))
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

  const reveal = useCallback(() => setRevealed(true), [])
  const next = useCallback(() => {
    setRevealed(false)
    setIndex(current => current + 1)
  }, [])

  useEffect(() => {
    if (loading || queue.length === 0 || index < queue.length) {
      return
    }
    finish([...new Set(queue.map(item => item.id))], queue.length)
  }, [index, queue, loading, finish])

  if (summary) {
    return (
      <SessionColumn>
        <LessonSummary summary={summary} unit={unit} onReview={onReview} onDone={onDone} />
      </SessionColumn>
    )
  }

  if (loading) {
    return <LoadingView label="Preparing lesson…" />
  }

  const current = queue[index]
  if (finishing || !current) {
    return <LoadingView label="Wrapping up…" />
  }

  const isLast = index === queue.length - 1
  return (
    <SessionColumn>
      <SessionBar
        segments={lessonSegments(queue, index, revealed)}
        label={`${itemNounHeading(unit)} in this lesson`}
        current={index + 1}
        total={queue.length}
      />
      <LessonCard
        key={current.id + ':' + current.question_type}
        item={current}
        language={language}
        unit={unit}
        isLast={isLast}
        revealed={revealed}
        autoplay={autoplay}
        onReveal={reveal}
        onNext={next}
      />
      {isLast ? (
        <SessionNote>
          <Pippy pose="happy" size={56} />
          Last one. Nice work.
        </SessionNote>
      ) : (
        <SessionFooter>
          <Button variant="quiet" onClick={onDone}>
            Back to the shore
          </Button>
        </SessionFooter>
      )}
    </SessionColumn>
  )
}
