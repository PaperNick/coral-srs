import type { PracticeSummaryData } from '../practice'
import { spelledCount } from '../format'
import { StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, IconNotYet, IconPractice, IconRight, IconRun, IconTime, StatTile } from './ui'

interface PracticeSummaryProps {
  summary: PracticeSummaryData
  onDone: () => void
  /** Another block of the same length (only offered after a time's up). */
  onMore?: () => void
}

/** The end of a practice session: the same six stats, with every summary showing the time. */
export function PracticeSummary({ summary, onDone, onMore }: PracticeSummaryProps) {
  const { timeUp } = summary
  return (
    <SummaryView
      pose="wink"
      eyebrow={timeUp ? 'Time’s up' : 'Practice complete'}
      title="Nice reps."
      text={
        timeUp
          ? `${spelledCount(timeUp.minutes)} minutes of practice, done.`
          : 'Here’s how this session went.'
      }
      stats={
        <StatGrid>
          <StatTile
            layout="center"
            icon={<IconPractice />}
            value={summary.answered}
            label="Answered"
          />
          <StatTile
            layout="center"
            tone="ok"
            icon={<IconRight />}
            value={summary.right}
            label="Right"
          />
          <StatTile
            layout="center"
            tone="no"
            icon={<IconNotYet />}
            value={summary.notYet}
            label="Not yet"
          />
          <StatTile layout="center" icon="%" value={summary.accuracy} label="Accuracy" />
          <StatTile layout="center" icon={<IconRun />} value={summary.bestRun} label="Best run" />
          <StatTile layout="center" icon={<IconTime />} value={summary.time} label="Time" />
        </StatGrid>
      }
      actions={
        <SummaryActions>
          <Button variant="primary" autoFocus onClick={onDone}>
            Back to the shore
          </Button>
          {timeUp && onMore && (
            <Button variant="secondary" icon={<IconTime />} onClick={onMore}>
              {spelledCount(timeUp.minutes)} more minutes
            </Button>
          )}
        </SummaryActions>
      }
    />
  )
}
