import { BudRow, StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, CoralBud, IconNotYet, IconReview, IconRight, IconTime, StatTile } from './ui'

export interface ReviewSummaryData {
  /** Words that were answered at least once. */
  reviewed: number
  /** Words that moved up a step. */
  movedUp: number
  right: number
  notYet: number
  accuracy: string
  reefWords: number
  time: string
}

interface ReviewSummaryProps {
  summary: ReviewSummaryData
  onDone: () => void
}

/**
 * The end of a review. When no word moved up there is no bud row: empty buds would read as a score.
 */
export function ReviewSummary({ summary, onDone }: ReviewSummaryProps) {
  const { reviewed, movedUp, right, notYet, accuracy, reefWords, time } = summary
  const anchored = movedUp === 0
  return (
    <SummaryView
      pose={anchored ? 'anchor' : 'happy'}
      eyebrow="Review complete"
      title={
        anchored ? (
          <>
            Anchored
            <br />
            for next time.
          </>
        ) : (
          <>
            Your reef grew
            <br />a little more colorful.
          </>
        )
      }
      text={
        anchored
          ? 'Nothing moved up this time. These words will come back soon, and that’s how they stick.'
          : 'Every answer helps these words hold a little longer.'
      }
      buds={anchored ? undefined : <BudRow grown={movedUp} total={reviewed} />}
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
        </SummaryActions>
      }
    />
  )
}
