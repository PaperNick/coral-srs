import type { ReactNode } from 'react'
import { formatCount } from '../format'
import { reviewEnding } from '../session'
import type { ReviewEnding } from '../session'
import { spelledSession } from '../timer'
import type { SessionMinutes } from '../timer'
import { BudRow, StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, CoralBud, IconNotYet, IconReview, IconRight, IconTime, StatTile } from './ui'
import type { PippyPose } from './ui'

/**
 * `timeUp` is set when the timer ended the review; `moreDue` is set when the review
 * length was reached with cards still due.
 */
export interface ReviewSummaryData {
  reviewed: number
  movedUp: number
  right: number
  notYet: number
  accuracy: string
  reefWords: number
  time: string
  timeUp?: { minutes: SessionMinutes; total: number }
  moreDue?: number
}

/**
 * `onMore` offers another review after a time's up or while more items are due.
 */
interface ReviewSummaryProps {
  summary: ReviewSummaryData
  onDone: () => void
  onMore?: () => void
}

const ENDINGS: Record<ReviewEnding, { pose: PippyPose; title: ReactNode; text: string }> = {
  perfect: {
    pose: 'wow',
    title: (
      <>
        Every word
        <br />
        moved up.
      </>
    ),
    text: 'Not a single miss. Nicely done.',
  },
  some: {
    pose: 'happy',
    title: (
      <>
        Your reef grew
        <br />a little more colorful.
      </>
    ),
    text: 'Every answer helps these words hold a little longer.',
  },
  none: {
    pose: 'anchor',
    title: (
      <>
        Anchored
        <br />
        for next time.
      </>
    ),
    text: 'Nothing moved up this time. These words will come back soon, and that’s how they stick.',
  },
}

/** The ending when the session timer ran out: kind, with the rest of the words waiting. */
function timeUpCopy(timeUp: { minutes: SessionMinutes; total: number }, reviewed: number) {
  const waiting = timeUp.total - reviewed
  return {
    pose: 'happy' as const,
    title: (
      <>
        {spelledSession(timeUp.minutes)}
        <br />
        well spent.
      </>
    ),
    text:
      waiting > 0
        ? `${formatCount(reviewed)} of ${formatCount(timeUp.total)} words reviewed. The other ${formatCount(waiting)} are waiting for next time.`
        : `${formatCount(reviewed)} of ${formatCount(timeUp.total)} words reviewed. The ones that need another look are waiting for next time.`,
  }
}

/**
 * The end of a review: perfect, some words moved up, none, or time's up. When nothing moved up
 * there is no bud row: empty buds would read as a score.
 */
export function ReviewSummary({ summary, onDone, onMore }: ReviewSummaryProps) {
  const {
    reviewed,
    movedUp,
    right,
    notYet,
    accuracy,
    reefWords,
    time,
    timeUp,
    moreDue = 0,
  } = summary
  const ending = reviewEnding(reviewed, movedUp)
  const copy = timeUp ? timeUpCopy(timeUp, reviewed) : ENDINGS[ending]
  const { pose, title } = copy
  // A review that stopped at its length says how many are left, instead of the usual line.
  const text =
    !timeUp && moreDue > 0
      ? `${formatCount(reviewed)} reviewed. ${formatCount(moreDue)} more are due, ready when you are.`
      : copy.text
  return (
    <SummaryView
      pose={pose}
      eyebrow={timeUp ? 'Time’s up' : 'Review complete'}
      title={title}
      text={text}
      buds={movedUp === 0 ? undefined : <BudRow grown={movedUp} total={reviewed} />}
      stats={
        <StatGrid>
          <StatTile layout="center" icon={<IconReview />} value={reviewed} label="Words reviewed" />
          <StatTile layout="center" tone="ok" icon={<IconRight />} value={right} label="Right" />
          <StatTile
            layout="center"
            tone="no"
            icon={<IconNotYet />}
            value={notYet}
            label="Not yet"
          />
          <StatTile layout="center" icon="%" value={accuracy} label="Accuracy" />
          <StatTile
            layout="center"
            tone="reef"
            icon={<CoralBud size={17} />}
            value={reefWords}
            label="Reef words"
          />
          <StatTile layout="center" icon={<IconTime />} value={time} label="Time" />
        </StatGrid>
      }
      actions={
        <SummaryActions>
          <Button variant="primary" autoFocus onClick={onDone}>
            Back to the shore
          </Button>
          {(timeUp || moreDue > 0) && onMore && (
            <Button variant="secondary" icon={<IconTime />} onClick={onMore}>
              Keep going
            </Button>
          )}
        </SummaryActions>
      }
    />
  )
}
