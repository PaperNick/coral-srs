import type { ReactNode } from 'react'
import styled from 'styled-components'
import { formatCount, itemNoun, itemNounHeading, itemNounPlural, itemNounSingular } from '../format'
import { reviewEnding } from '../session'
import type { ReviewEnding } from '../session'
import { spelledSession } from '../timer'
import type { SessionMinutes } from '../timer'
import { color, font } from '../styles/tokens'
import { BudRow, StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, CoralBud, IconNotYet, IconReview, IconRight, IconTime, StatTile } from './ui'
import type { PippyPose } from './ui'

/**
 * `grew` counts the items whose next review is further away than before; `timeUp` is set when
 * the timer ended the review; `moreDue` is set when the review length was reached with items
 * still due; `dueTomorrow` is the items that come due within the next day.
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
  unit?: string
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

interface ReviewCopy {
  pose: PippyPose
  title: ReactNode
  text: string
}

function endingCopy(
  ending: ReviewEnding,
  reviewed: number,
  grew: number,
  unit?: string
): ReviewCopy {
  if (ending === 'perfect') {
    return {
      pose: 'wow',
      title: (
        <>
          Every {itemNounSingular(unit)}
          <br />
          got stronger.
        </>
      ),
      text: 'Not a single miss. They will wait longer before they come back.',
    }
  }
  if (ending === 'some') {
    return {
      pose: 'happy',
      title: (
        <>
          Your reef grew
          <br />a little more colorful.
        </>
      ),
      text: `${formatCount(grew)} of ${formatCount(reviewed)} ${itemNoun(reviewed, unit)} got stronger. They will wait longer before they come back.`,
    }
  }
  return {
    pose: 'anchor',
    title: (
      <>
        Anchored
        <br />
        for next time.
      </>
    ),
    text: `No ${itemNounSingular(unit)} got stronger this time. They will come back soon, and that’s how they stick.`,
  }
}

/** The ending when the session timer ran out: kind, with the rest of the items waiting. */
function timeUpCopy(
  timeUp: { minutes: SessionMinutes; total: number },
  reviewed: number,
  unit?: string
): ReviewCopy {
  const waiting = timeUp.total - reviewed
  const progress = `${formatCount(reviewed)} of ${formatCount(timeUp.total)} ${itemNoun(timeUp.total, unit)} reviewed.`
  return {
    pose: 'happy',
    title: (
      <>
        {spelledSession(timeUp.minutes)}
        <br />
        well spent.
      </>
    ),
    text:
      waiting > 0
        ? `${progress} The other ${formatCount(waiting)} are waiting for next time.`
        : `${progress} The ones that need another look are waiting for next time.`,
  }
}

function reviewCopy(summary: ReviewSummaryData, unit?: string): ReviewCopy {
  const { reviewed, grew, timeUp, moreDue = 0 } = summary
  if (timeUp) {
    return timeUpCopy(timeUp, reviewed, unit)
  }
  const copy = endingCopy(reviewEnding(reviewed, grew), reviewed, grew, unit)
  if (moreDue === 0) {
    return copy
  }
  // A review that stopped at its length says how many are left, instead of the usual line.
  return {
    ...copy,
    text: `${formatCount(reviewed)} reviewed. ${formatCount(moreDue)} more are due, ready when you are.`,
  }
}

/**
 * The end of a review: perfect, some words got stronger, none, or time's up. When none did there
 * is no bud row: empty buds would read as a score.
 */
export function ReviewSummary({ summary, unit, onDone, onMore }: ReviewSummaryProps) {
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
  const { pose, title, text } = reviewCopy(summary, unit)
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
              label={`${itemNounHeading(unit)} reviewed`}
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
              label={`Reef ${itemNounPlural(unit)}`}
            />
            <StatTile layout="center" icon={<IconTime />} value={time} label="Time" />
          </StatGrid>
          {dueTomorrow > 0 && (
            <Tomorrow>
              {`Tomorrow: ${formatCount(dueTomorrow)} ${itemNoun(dueTomorrow, unit)} ${dueTomorrow === 1 ? 'is' : 'are'} due`}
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
