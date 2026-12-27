import { itemNoun, itemNounHeading, spelledCount } from '../format'
import { StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, IconLearn, IconNext, IconReview, IconTime, StatTile } from './ui'

export interface LessonSummaryData {
  learned: number
  steps: number
  time: string
}

interface LessonSummaryProps {
  summary: LessonSummaryData
  unit?: string
  onReview: () => void
  onDone: () => void
}

/** The end of a lesson. "Review them now" is the primary step: new words are freshest right away. */
export function LessonSummary({ summary, unit, onReview, onDone }: LessonSummaryProps) {
  const { learned, steps, time } = summary
  return (
    <SummaryView
      pose="study"
      eyebrow="Lesson complete"
      title={
        <>
          {spelledCount(learned)} new {itemNoun(learned, unit)}
          <br />
          on your reef.
        </>
      }
      text="Lock them in with a quick review while they’re fresh."
      stats={
        <StatGrid>
          <StatTile
            layout="center"
            tone="ok"
            icon={<IconLearn />}
            value={learned}
            label={`${itemNounHeading(unit)} learned`}
          />
          <StatTile layout="center" icon={<IconNext />} value={steps} label="Steps" />
          <StatTile layout="center" icon={<IconTime />} value={time} label="Time" />
        </StatGrid>
      }
      actions={
        <SummaryActions>
          <Button variant="primary" icon={<IconReview />} autoFocus onClick={onReview}>
            Review them now
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Back to the shore
          </Button>
        </SummaryActions>
      }
    />
  )
}
