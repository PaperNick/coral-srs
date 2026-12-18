import type { ReactNode } from 'react'
import styled from 'styled-components'
import { formatCount } from '../format'
import { reviewEnding } from '../session'
import type { ReviewEnding } from '../session'
import { spelledSession } from '../timer'
import type { SessionMinutes } from '../timer'
import { color, font } from '../styles/tokens'
import { BudRow, StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, CoralBud, IconNotYet, IconReview, IconRight, IconTime, StatTile } from './ui'
import type { PippyPose } from './ui'

/**
 * `grew` counts the words whose next review is further away than before; `timeUp` is set when
 * the timer ended the review; `moreDue` is set when the review length was reached with cards
 * still due; `dueTomorrow` is the words that come due within the next day.
 */
export interface ReviewSummaryData {
  reviewed: number
  grew: number
  right: number
  notYet: number
  accuracy: string
  reefWords: number
  time: string
  timeUp?: { minutes: SessionMinutes; total: number }
  moreDue?: number
  dueTomorrow?: number
}

/**
 * `onMore` offers another review after a time's up or while more items are due.
 */
interface ReviewSummaryProps {
  summary: ReviewSummaryData
  onDone: () => void
  onMore?: () => void
}

const Tomorrow = styled.div`
  width: fit-content;
  margin: 0 auto 18px;
  padding: 8px 14px;
  border-radius: 99px;
  background: ${color.surface};
  color: ${color.textSecondary};
  font: 700 14px/1 ${font.body};
`

const ENDINGS: Record<
  ReviewEnding,
  { pose: PippyPose; title: ReactNode; text: (reviewed: number, grew: number) => string }
> = {
  perfect: {
    pose: 'wow',
    title: (
      <>
        Every word
        <br />
        got stronger.
      </>
    ),
    text: () => 'Not a single miss. They will wait longer before they come back.',
  },
  some: {
    pose: 'happy',
    title: (
      <>
        Your reef grew
        <br />a little more colorful.
      </>
    ),
    text: (reviewed, grew) =>
      `${formatCount(grew)} of ${formatCount(reviewed)} words got stronger. They will wait longer before they come back.`,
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
    text: () =>
      'No word got stronger this time. They will come back soon, and that’s how they stick.',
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
 * The end of a review: perfect, some words got stronger, none, or time's up. When none did there
 * is no bud row: empty buds would read as a score.
 */
export function ReviewSummary({ summary, onDone, onMore }: ReviewSummaryProps) {
  const {
    reviewed,
    grew,
    right,
    notYet,
    accuracy,
    reefWords,
    time,
    timeUp,
    moreDue = 0,
    dueTomorrow = 0,
  } = summary
  const ending = reviewEnding(reviewed, grew)
  const copy = timeUp
    ? timeUpCopy(timeUp, reviewed)
    : { ...ENDINGS[ending], text: ENDINGS[ending].text(reviewed, grew) }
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
      buds={grew === 0 ? undefined : <BudRow grown={grew} total={reviewed} />}
      stats={
        <>
          <StatGrid>
            <StatTile
              layout="center"
              icon={<IconReview />}
              value={reviewed}
              label="Words reviewed"
            />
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
          {dueTomorrow > 0 && (
            <Tomorrow>
              Tomorrow: {formatCount(dueTomorrow)} {dueTomorrow === 1 ? 'word is' : 'words are'} due
            </Tomorrow>
          )}
        </>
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
