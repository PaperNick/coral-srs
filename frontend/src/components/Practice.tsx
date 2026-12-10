import { useCallback, useState } from 'react'
import { usePracticeQueue } from '../hooks/usePracticeQueue'
import { emptyTally, practiceSummary, tallyAnswer, tallyOverride } from '../practice'
import type { PracticeSummaryData } from '../practice'
import LoadingView from './LoadingView'
import PracticeCard from './PracticeCard'
import { PracticeSummary } from './PracticeSummary'
import { SessionColumn, SessionFooter, Tally } from './study'
import { Button } from './ui'

/** How many cards later a miss, or a card shown without a score, comes back. */
const MISS_RETURNS_AFTER = 4
const SHOWN_RETURNS_AFTER = 2

interface PracticeProps {
  dataset: string
  /** Language tag of the deck, for the word's font and direction. */
  language: string
  autoplay: boolean
  markCorrect: boolean
  onStop: () => void
}

/** Endless practice: cards keep coming until you finish. */
export default function Practice({
  dataset,
  language,
  autoplay,
  markCorrect,
  onStop,
}: PracticeProps) {
  const [tally, setTally] = useState(emptyTally)
  const [summary, setSummary] = useState<PracticeSummaryData | null>(null)
  const { current, turn, startedAt, advance, requeue } = usePracticeQueue(dataset, onStop)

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

  const finish = () => {
    if (tally.answered === 0) {
      onStop()
      return
    }
    setSummary(practiceSummary(tally, Date.now() - startedAt))
  }

  if (summary) {
    return (
      <SessionColumn>
        <PracticeSummary summary={summary} onDone={onStop} />
      </SessionColumn>
    )
  }

  if (!current) {
    return <LoadingView label="Warming up…" />
  }

  return (
    <SessionColumn>
      <Tally right={tally.correct} notYet={tally.wrong} run={tally.run} count={tally.answered} />
      <PracticeCard
        key={turn}
        item={current}
        language={language}
        autoplay={autoplay}
        markCorrect={markCorrect}
        onAnswered={answered}
        onShown={shown}
        onOverride={override}
        onNext={advance}
      />
      <SessionFooter>
        <Button variant="quiet" onClick={finish}>
          Finish practice
        </Button>
      </SessionFooter>
    </SessionColumn>
  )
}
