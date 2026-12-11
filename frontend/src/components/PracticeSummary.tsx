import { spelledCount } from '../format'
import type { PracticeSummaryData } from '../practice'
import { spelledSession } from '../timer'
import { StatGrid, SummaryActions, SummaryView } from './summary'
import {
  Button,
  IconNotYet,
  IconPractice,
  IconRight,
  IconRound,
  IconRun,
  IconTime,
  StatTile,
} from './ui'

/**
 * `onMore` offers another round, or another block after a time's up.
 */
interface PracticeSummaryProps {
  summary: PracticeSummaryData
  onDone: () => void
  onMore?: () => void
}

function summaryText(summary: PracticeSummaryData, roundDone: boolean): string {
  if (summary.timeUp) {
    return `${spelledSession(summary.timeUp.minutes)} of practice, done.`
  }
  if (roundDone) {
    return 'Every card in this round is right now. Misses came back until they stuck.'
  }
  return 'Here’s how this session went.'
}

/** The end of a practice session: the same six stats, with every summary showing the time. */
export function PracticeSummary({ summary, onDone, onMore }: PracticeSummaryProps) {
  const { timeUp, round } = summary
  // A finished round has its own ending; a timer that ran out first keeps the time's up one.
  const roundDone = round !== undefined && !timeUp
  return (
    <SummaryView
      pose={roundDone ? 'bud' : 'wink'}
      eyebrow={timeUp ? 'Time’s up' : roundDone ? 'Round complete' : 'Practice complete'}
      title={
        roundDone ? (
          <>
            {spelledCount(round.size)} {round.size === 1 ? 'card' : 'cards'},
            <br />
            all anchored.
          </>
        ) : (
          'Nice reps.'
        )
      }
      text={summaryText(summary, roundDone)}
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
              Keep going
            </Button>
          )}
          {roundDone && onMore && (
            <Button variant="secondary" icon={<IconRound />} onClick={onMore}>
              Another round
            </Button>
          )}
        </SummaryActions>
      }
    />
  )
}
