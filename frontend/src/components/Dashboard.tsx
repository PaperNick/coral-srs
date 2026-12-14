import { Fragment, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { DEFAULT_LESSON_SIZE, formatDuration as formatInterval } from '@shared/domain'
import type { AnswerMode, DatasetSummary } from '@shared/types'
import { formatCount } from '../format'
import { deckGlyph, groupByLanguage, languageGlyph, languageName } from '../lang'
import { reviewBatch } from '../sessionLength'
import type { SessionLength } from '../sessionLength'
import { formatSession } from '../timer'
import type { SessionMinutes } from '../timer'
import {
  DeckHead,
  DeckProgress,
  Legend,
  LanguageHeader,
  NowActions,
  ReefHero,
  ReviewCell,
  ReviewNote,
  StepBuckets,
} from './deck'
import type { BucketSpec } from './deck'
import { describeInterval, toInterval } from './steps/interval'
import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  IconDeckSettings,
  IconEdit,
  IconHidden,
  IconRecall,
  IconLearn,
  IconPractice,
  IconReview,
  Loading,
  Modal,
  ModalFooter,
  Pippy,
  ProgressBar,
  StatTile,
  WaveDivider,
} from './ui'
import type { PippyPose } from './ui'
import {
  Count,
  Dash,
  Gap,
  Greet,
  LangGrid,
  LanguageSection,
  PracticeGrid,
  PracticeList,
  Spaced,
  Stack,
  Tiles,
} from './Dashboard.styles'

/**
 * `sessionLimitOf` returns undefined for no limit; `customLengthOf` is a deck's own length, if any.
 */
interface DashboardProps {
  datasets: DatasetSummary[] | null
  onPractice: (id: string) => void
  onLesson: (id: string) => void
  onReview: (id: string) => void
  onEditStages: (id: string) => void
  answerModeOf: (deck: DatasetSummary) => AnswerMode
  sessionMinutes: SessionMinutes
  sessionLimitOf: (deckId: string) => number | undefined
  customLengthOf: (deckId: string) => SessionLength | undefined
  onDeckSettings: (id: string) => void
  /** Decks hidden from the home screen (filtered out of `datasets`). */
  hiddenCount: number
  onShowDecks: () => void
}

function itemNoun(dataset: DatasetSummary): string {
  return dataset.type === 'vocabulary' ? 'words' : 'characters'
}

function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) {
    return 'Good morning.'
  }
  return hour < 18 ? 'Good afternoon.' : 'Good evening.'
}

/** A rough review pace: about half a minute per word, the brand's daily-plan copy. */
function estimateMinutes(due: number): number {
  return Math.max(1, Math.round(due / 2))
}

/** Pippy's mood follows the day: waving when there's work, curious about new words, resting at low tide. */
function greetingPose(due: number, newCount: number): PippyPose {
  if (due > 0) {
    return 'wave'
  }
  return newCount > 0 ? 'curious' : 'sleepy'
}

function reefPercent(dataset: DatasetSummary): number {
  return dataset.total ? Math.round(((dataset.reef ?? 0) / dataset.total) * 100) : 0
}

function bucketsOf(dataset: DatasetSummary): BucketSpec[] {
  return (dataset.stages ?? []).map(stage => {
    if (!stage.interval) {
      return { id: stage.id, count: stage.count, label: stage.name, color: stage.color }
    }
    return {
      id: stage.id,
      count: stage.count,
      label: formatInterval(stage.interval),
      longLabel: describeInterval(toInterval(stage.interval)),
      color: stage.color,
    }
  })
}

/** "~3 min" as a guess, or "up to 5 min" when a session timer will end it. */
function reviewLength(due: number, sessionMinutes: SessionMinutes): string {
  return sessionMinutes > 0
    ? `up to ${formatSession(sessionMinutes)}`
    : `~${estimateMinutes(due)} min`
}

/** The one clear next step: review first, otherwise learn, otherwise rest. */
function DeckActions({
  dataset,
  sessionMinutes,
  reviewLimit,
  onLesson,
  onReview,
}: Pick<DashboardProps, 'onLesson' | 'onReview' | 'sessionMinutes'> & {
  dataset: DatasetSummary
  reviewLimit: number | undefined
}) {
  const due = dataset.due ?? 0
  const newCount = dataset.new ?? 0
  const learnCount = Math.min(dataset.srs?.lessonSize ?? DEFAULT_LESSON_SIZE, newCount)

  const batch = reviewBatch(due, reviewLimit)
  const hasDue = due > 0
  const hasNew = newCount > 0

  const review = (
    <Button
      variant="primary"
      size="lg"
      icon={<IconReview size={26} />}
      meta={hasDue ? reviewLength(batch, sessionMinutes) : undefined}
      onClick={() => onReview(dataset.id)}
      disabled={!hasDue}
    >
      {hasDue ? (
        <>
          Review <Count>{formatCount(batch)}</Count>
        </>
      ) : (
        'All caught up'
      )}
    </Button>
  )

  const learn = (
    <Button
      variant={hasDue ? 'secondary' : 'primary'}
      size="lg"
      icon={<IconLearn size={20} />}
      meta={!hasDue && hasNew ? 'lesson' : undefined}
      onClick={() => onLesson(dataset.id)}
      disabled={!hasNew}
    >
      {hasNew ? `Learn ${learnCount} new` : 'No new words'}
    </Button>
  )

  const nothingDue = (
    <Button size="lg" disabled>
      Nothing due
    </Button>
  )

  return (
    <NowActions>
      {hasDue || !hasNew ? (
        <ReviewCell>
          {review}
          {batch < due && (
            <ReviewNote>
              {formatCount(batch)} of {formatCount(due)} due. The rest are next.
            </ReviewNote>
          )}
        </ReviewCell>
      ) : (
        learn
      )}
      {hasDue ? learn : nothingDue}
    </NowActions>
  )
}

interface DeckDetailsProps {
  dataset: DatasetSummary
  open: boolean
  onClose: () => void
  onReview: (id: string) => void
  onEditStages: (id: string) => void
  reviewLimit: number | undefined
}

/** The full deck numbers that moved off the dashboard card. */
function DeckDetails({
  dataset,
  open,
  onClose,
  onReview,
  onEditStages,
  reviewLimit,
}: DeckDetailsProps) {
  const reef = dataset.reef ?? 0
  const learning = dataset.learning ?? 0
  const due = dataset.due ?? 0
  const newCount = dataset.new ?? 0
  const total = dataset.total || 1

  return (
    <Modal open={open} onClose={onClose} title={dataset.name}>
      <ReefHero reef={reef} percent={reefPercent(dataset)} />
      <Spaced>
        <ProgressBar
          growKey={`details:${dataset.id}`}
          size="lg"
          onSurface
          segments={[
            { tone: 'reef', value: (reef / total) * 100 },
            { tone: 'learn', value: (learning / total) * 100 },
          ]}
        />
      </Spaced>
      <Legend
        items={[
          { color: 'var(--paint-sun)', label: `Reef ${formatCount(reef)}` },
          { color: 'var(--paint-coral)', label: `Learning ${formatCount(learning)}` },
          { color: 'var(--color-border)', label: `New ${formatCount(newCount)}` },
        ]}
      />
      <Tiles>
        <StatTile value={newCount} label="New" />
        <StatTile value={learning} label="Learning" />
        <StatTile value={due} label="Due now" tone="due" />
      </Tiles>
      <ModalFooter>
        <Button
          variant="quiet"
          icon={<IconEdit size={18} />}
          onClick={() => {
            onEditStages(dataset.id)
            onClose()
          }}
        >
          Review steps
        </Button>
        <Button variant="primary" onClick={() => onReview(dataset.id)} disabled={due === 0}>
          {due > 0 ? `Review ${formatCount(reviewBatch(due, reviewLimit))}` : 'Nothing due'}
        </Button>
      </ModalFooter>
    </Modal>
  )
}

/** The chip that shows a deck is not answered the default way (typing). */
function AnswerChip({ mode }: { mode: AnswerMode }) {
  return mode === 'check' ? <Chip icon={<IconRecall />}>Check yourself</Chip> : null
}

function SettingsButton({ onClick }: { onClick: () => void }) {
  return (
    <IconButton label="Deck settings" onClick={onClick}>
      <IconDeckSettings />
    </IconButton>
  )
}

interface SrsDeckProps extends Pick<
  DashboardProps,
  'onLesson' | 'onReview' | 'onEditStages' | 'onDeckSettings' | 'sessionMinutes'
> {
  dataset: DatasetSummary
  reviewLimit: number | undefined
  mode: AnswerMode
  onOpenDetails: () => void
}

function SrsDeck({
  dataset,
  mode,
  sessionMinutes,
  reviewLimit,
  onLesson,
  onReview,
  onEditStages,
  onDeckSettings,
  onOpenDetails,
}: SrsDeckProps) {
  return (
    <Card as="article">
      <DeckHead
        glyph={deckGlyph(dataset)}
        lang={dataset.language}
        title={dataset.name}
        meta={
          <>
            <Chip tone="hot">Smart review</Chip>
            <AnswerChip mode={mode} />
            {formatCount(dataset.total)} {itemNoun(dataset)}
          </>
        }
        actions={<SettingsButton onClick={() => onDeckSettings(dataset.id)} />}
        inlineActions
      />
      <DeckActions
        dataset={dataset}
        sessionMinutes={sessionMinutes}
        reviewLimit={reviewLimit}
        onLesson={onLesson}
        onReview={onReview}
      />
      <DeckProgress
        deckName={dataset.name}
        total={dataset.total}
        reef={dataset.reef ?? 0}
        learning={dataset.learning ?? 0}
        growKey={`card:${dataset.id}`}
        onOpen={onOpenDetails}
      />
      <Gap />
      <StepBuckets
        buckets={bucketsOf(dataset)}
        reef={dataset.reef ?? 0}
        deckName={dataset.name}
        onEdit={() => onEditStages(dataset.id)}
      />
    </Card>
  )
}

function PracticeDeck({
  dataset,
  mode,
  length,
  compact,
  onPractice,
  onDeckSettings,
}: {
  dataset: DatasetSummary
  mode: AnswerMode
  /** The deck's own session length, shown only when it has one. */
  length: SessionLength | undefined
  compact: boolean
  onPractice: (id: string) => void
  onDeckSettings: (id: string) => void
}) {
  return (
    <Card as="article" compact={compact}>
      <DeckHead
        compact={compact}
        glyph={deckGlyph(dataset)}
        lang={dataset.language}
        title={dataset.name}
        meta={
          <>
            <Chip>Practice</Chip>
            <AnswerChip mode={mode} />
            {length && <Chip>{length.on ? `Round of ${length.amount}` : 'Endless'}</Chip>}
            {formatCount(dataset.total)} {itemNoun(dataset)}
          </>
        }
        actions={
          <>
            <Button icon={<IconPractice size={18} />} onClick={() => onPractice(dataset.id)}>
              Practice
            </Button>
            <SettingsButton onClick={() => onDeckSettings(dataset.id)} />
          </>
        }
      />
    </Card>
  )
}

/**
 * The Shore: decks grouped by language. A smart-review deck leads with the one next
 * action, then its reef progress, then the review-step buckets ending at the reef.
 * Full numbers live behind the progress tap.
 */
export default function Dashboard({
  datasets,
  onPractice,
  onLesson,
  onReview,
  onEditStages,
  answerModeOf,
  sessionMinutes,
  sessionLimitOf,
  customLengthOf,
  onDeckSettings,
  hiddenCount,
  onShowDecks,
}: DashboardProps) {
  // The details modal keeps its deck while it plays its exit, so closing never flashes empty.
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const openDetails = (id: string) => {
    setDetailsId(id)
    setDetailsOpen(true)
  }

  const groups = useMemo(() => groupByLanguage(datasets ?? []), [datasets])

  if (!datasets) {
    return <Loading label="Loading your reef…" />
  }

  if (!datasets.length && hiddenCount > 0) {
    return (
      <EmptyState
        pose="sleepy"
        title="The shore is quiet."
        action={
          <Button variant="primary" icon={<IconHidden size={20} />} onClick={onShowDecks}>
            Show a deck
          </Button>
        }
      >
        All your decks are hidden. Your progress is safe.
      </EmptyState>
    )
  }
  if (!datasets.length) {
    return (
      <EmptyState pose="curious" title="Your reef is quiet.">
        Add a deck and watch it come alive. Decks live in <code>data/datasets.json</code>.
      </EmptyState>
    )
  }

  const totalDue = datasets.reduce((sum, dataset) => sum + (dataset.due ?? 0), 0)
  const totalNew = datasets.reduce((sum, dataset) => sum + (dataset.new ?? 0), 0)
  // The estimate is for what you would review now: each deck's next batch.
  const totalMinutes = estimateMinutes(
    datasets.reduce(
      (sum, dataset) => sum + reviewBatch(dataset.due ?? 0, sessionLimitOf(dataset.id)),
      0
    )
  )
  const detailsDataset = datasets.find(dataset => dataset.id === detailsId)

  return (
    <Dash>
      <Greet>
        <div>
          <h1>{greeting(new Date())}</h1>
          {totalDue > 0 ? (
            <p>
              {formatCount(totalDue)} review{totalDue === 1 ? '' : 's'} waiting. That’s about{' '}
              {totalMinutes} minute{totalMinutes === 1 ? '' : 's'}.
            </p>
          ) : totalNew > 0 ? (
            <p>The water’s calm. A good time to learn something new.</p>
          ) : (
            <p>The water’s calm. Nothing is due right now.</p>
          )}
        </div>
        <Pippy pose={greetingPose(totalDue, totalNew)} size={96} />
      </Greet>

      {groups.map(([code, group], index) => {
        const srsDecks = group.filter(dataset => dataset.mode === 'srs')
        const practiceDecks = group.filter(dataset => dataset.mode !== 'srs')
        const beside = srsDecks.length === 1 && practiceDecks.length > 0
        const header = (
          <LanguageHeader
            id={`lang-${code}`}
            lang={code}
            name={languageName(code)}
            glyph={languageGlyph(code, languageName(code))}
            count={group.length}
          />
        )
        const practice = practiceDecks.map(dataset => (
          <PracticeDeck
            key={dataset.id}
            dataset={dataset}
            mode={answerModeOf(dataset)}
            length={customLengthOf(dataset.id)}
            compact={beside}
            onPractice={onPractice}
            onDeckSettings={onDeckSettings}
          />
        ))
        const srs = srsDecks.map(dataset => (
          <SrsDeck
            key={dataset.id}
            dataset={dataset}
            mode={answerModeOf(dataset)}
            sessionMinutes={sessionMinutes}
            reviewLimit={sessionLimitOf(dataset.id)}
            onLesson={onLesson}
            onReview={onReview}
            onEditStages={onEditStages}
            onDeckSettings={onDeckSettings}
            onOpenDetails={() => openDetails(dataset.id)}
          />
        ))

        return (
          <Fragment key={code}>
            {index > 0 && <WaveDivider depth={index - 1} />}
            <LanguageSection
              $afterWave={index > 0}
              style={{ '--i': index + 1 } as CSSProperties}
              aria-labelledby={`lang-${code}`}
            >
              {header}
              {beside ? (
                <LangGrid>
                  {srs}
                  <PracticeList>{practice}</PracticeList>
                </LangGrid>
              ) : (
                <Stack>
                  {srs}
                  {practiceDecks.length > 0 && <PracticeGrid>{practice}</PracticeGrid>}
                </Stack>
              )}
            </LanguageSection>
          </Fragment>
        )
      })}

      {detailsDataset && (
        <DeckDetails
          dataset={detailsDataset}
          open={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          onReview={onReview}
          onEditStages={onEditStages}
          reviewLimit={sessionLimitOf(detailsDataset.id)}
        />
      )}
    </Dash>
  )
}
