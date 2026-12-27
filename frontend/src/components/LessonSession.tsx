import { useCallback, useEffect, useRef, useState } from 'react'
import { useKnownItems } from '../hooks/useKnownItems'
import { useShortcut } from '../hooks/useShortcut'
import { SHORTCUTS } from '../shortcuts'
import { store } from '../store'
import { formatClock, itemNounHeading } from '../format'
import { expandSteps, lessonSegments, nextLessonSize } from '../session'
import LessonCard from './LessonCard'
import LoadingView from './LoadingView'
import { LessonSummary } from './LessonSummary'
import type { LessonSummaryData } from './LessonSummary'
import { SessionBar, SessionColumn, SessionFooter, SessionNote } from './study'
import { Button, CoralBud, Pippy, UndoToast } from './ui'
import type { LessonStep as ReviewCardType } from '@shared/types'

interface LessonSessionProps {
  dataset: string
  language: string
  unit?: string
  autoplay: boolean
  onDone: () => void
  onReview: () => void
  onMore: () => void
}

/** How many items another lesson would teach; 0 if the deck can't be read. */
async function moreWords(dataset: string): Promise<number> {
  const response = await store.getDatasets().catch(() => null)
  if (!response) {
    return 0
  }
  const deck = response.datasets.find(entry => entry.id === dataset)
  return deck ? nextLessonSize(deck) : 0
}

/** Teach new items one step at a time, then show the lesson overview. */
export default function LessonSession({
  dataset,
  language,
  unit,
  autoplay,
  onDone,
  onReview,
  onMore,
}: LessonSessionProps) {
  const [queue, setQueue] = useState<ReviewCardType[]>([])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [finishing, setFinishing] = useState(false)
  const [summary, setSummary] = useState<LessonSummaryData | null>(null)
  const [revealed, setRevealed] = useState(false)
  const doneRef = useRef(false)
  const startedAtRef = useRef(0)
  /** Steps gone through, which a skipped card's are not. */
  const stepsRef = useRef(0)
  const showStep = useCallback((nextIndex: number, nextRevealed: boolean) => {
    setIndex(nextIndex)
    setRevealed(nextRevealed)
  }, [])
  const known = useKnownItems({
    dataset,
    queue,
    index,
    revealed,
    finished: doneRef,
    showStep,
  })

  const finish = useCallback(
    async (lessonIds: number[]) => {
      if (doneRef.current) {
        return
      }
      doneRef.current = true
      setFinishing(true)

      const { taught, known: knownIds } = known.split(lessonIds)
      const result = await store.completeLesson(dataset, taught, knownIds).catch(() => null)
      const learned = result ? Math.max(0, result.learned - knownIds.length) : taught.length

      // Only a lesson where every card was known offers the next one straight away.
      const more = learned === 0 && knownIds.length > 0 ? await moreWords(dataset) : 0

      setSummary({
        more,
        learned,
        known: knownIds.length,
        steps: stepsRef.current,
        time: formatClock((Date.now() - startedAtRef.current) / 1000),
      })
      setFinishing(false)
    },
    [dataset, known.split]
  )

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setSummary(null)
      setRevealed(false)
      doneRef.current = false
      stepsRef.current = 0
      known.reset()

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
  }, [dataset, onDone, known.reset])

  const reveal = useCallback(() => setRevealed(true), [])
  const next = useCallback(() => {
    stepsRef.current += 1
    known.clearUndo()
    setRevealed(false)
    setIndex(current => current + 1)
  }, [known.clearUndo])
  useShortcut(SHORTCUTS.undo, known.undo, known.canUndo && !finishing && summary === null)

  useEffect(() => {
    if (loading || queue.length === 0 || index < queue.length) {
      return
    }
    finish([...new Set(queue.map(item => item.id))])
  }, [index, queue, loading, finish])

  if (summary) {
    return (
      <SessionColumn>
        <LessonSummary
          summary={summary}
          unit={unit}
          onReview={onReview}
          onDone={onDone}
          onMore={onMore}
        />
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
        onKnown={known.skip}
      />
      {!isLast && (
        <SessionFooter>
          <Button variant="quiet" onClick={() => known.save().then(onDone)}>
            Back to the shore
          </Button>
        </SessionFooter>
      )}
      {isLast && (
        <SessionNote>
          <Pippy pose="happy" size={56} />
          Last one. Nice work.
        </SessionNote>
      )}
      {known.notice && (
        <UndoToast
          key={known.notice.id}
          icon={<CoralBud size={20} />}
          onUndo={known.undo}
          onDismiss={known.dismissNotice}
        >
          <span lang={language}>{known.notice.characters}</span> is on your reef.
        </UndoToast>
      )}
    </SessionColumn>
  )
}
