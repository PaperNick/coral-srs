import { itemNoun, itemNounHeading, spelledCount } from '../format'
import { StatGrid, SummaryActions, SummaryView } from './summary'
import { Button, IconLearn, IconNext, IconReview, IconTime, StatTile } from './ui'

/**
 * @property learned - Items taught; `known` ones went straight to the reef.
 * @property more - Items another lesson would teach, offered when every item here was known.
 */
export interface LessonSummaryData {
  learned: number
  known: number
  more: number
  steps: number
  time: string
}

interface LessonSummaryProps {
  summary: LessonSummaryData
  unit?: string
  onReview: () => void
  onDone: () => void
  onMore: () => void
}

const REVIEW_TEXT = 'Lock them in with a quick review while they’re fresh.'

function knownItemsText(known: number, unit?: string): string {
  return `The ${itemNoun(known, unit)} you already knew went to your reef.`
}

function summaryText(allKnown: boolean, known: number, unit?: string): string {
  if (known === 0) {
    return REVIEW_TEXT
  }
  const knownText = knownItemsText(known, unit)
  return allKnown ? knownText : `${knownText} ${REVIEW_TEXT}`
}

function summaryTitle(allKnown: boolean, learned: number, known: number, unit?: string) {
  if (allKnown) {
    return (
      <>
        You knew
        <br />
        {known === 1 ? 'it' : 'them all'}.
      </>
    )
  }
  return (
    <>
      {spelledCount(learned)} new {itemNoun(learned, unit)}
      <br />
      on your reef.
    </>
  )
}

interface LessonActionsProps {
  allKnown: boolean
  more: number
  onReview: () => void
  onDone: () => void
  onMore: () => void
}

function LessonActions({ allKnown, more, onReview, onDone, onMore }: LessonActionsProps) {
  if (!allKnown) {
    return (
      <SummaryActions>
        <Button variant="primary" icon={<IconReview />} autoFocus onClick={onReview}>
          Review them now
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Back to the shore
        </Button>
      </SummaryActions>
    )
  }
  return (
    <SummaryActions>
      {more > 0 && (
        <Button variant="primary" icon={<IconLearn />} autoFocus onClick={onMore}>
          Learn {more} more
        </Button>
      )}
      <Button variant={more > 0 ? 'secondary' : 'primary'} autoFocus={more === 0} onClick={onDone}>
        Back to the shore
      </Button>
    </SummaryActions>
  )
}

/**
 * The end of a lesson. "Review them now" is the primary step: new words are freshest right away.
 * When every word was already known there is nothing to review, so the next lesson is offered.
 */
export function LessonSummary({ summary, unit, onReview, onDone, onMore }: LessonSummaryProps) {
  const { learned, known, more, steps, time } = summary
  const allKnown = learned === 0 && known > 0
  return (
    <SummaryView
      pose={allKnown ? 'wow' : 'study'}
      eyebrow="Lesson complete"
      title={summaryTitle(allKnown, learned, known, unit)}
      text={summaryText(allKnown, known, unit)}
      stats={
        allKnown ? null : (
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
        )
      }
      actions={
        <LessonActions
          allKnown={allKnown}
          more={more}
          onReview={onReview}
          onDone={onDone}
          onMore={onMore}
        />
      }
    />
  )
}
