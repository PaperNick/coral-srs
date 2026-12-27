import { Fragment, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { emptyBands, resolveAnswerMode, resolveSrsSettings } from '@shared/domain'
import type { AnswerMode, DatasetSummary } from '@shared/types'
import { ANSWER_MODE_LABELS } from '../answerModes'
import { nextLessonSize } from '../session'
import { formatCount, formatItems, itemNounPlural } from '../format'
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
  ReefWordsDialog,
  MemoryRow,
} from './deck'
import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  IconDeckSettings,
  IconHidden,
  IconRecall,
  IconLearn,
  IconPractice,
  IconReview,
  IconType,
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
 * `datasets` leaves out hidden decks (`hiddenCount` counts them); `sessionLimitOf` returns
 * undefined for no limit; `customLengthOf` is a deck's own length, if any.
 * @property welcomeNote - Replaces the greeting's line, right after the welcome.
 */
interface DashboardProps {
  datasets: DatasetSummary[] | null
  onPractice: (id: string) => void
  onLesson: (id: string) => void
  onReview: (id: string) => void
  onChanged: () => void
  answerModeOf: (deck: DatasetSummary) => AnswerMode
  sessionMinutes: SessionMinutes
  sessionLimitOf: (deckId: string) => number | undefined
  customLengthOf: (deckId: string) => SessionLength | undefined
  onDeckSettings: (id: string) => void
  hiddenCount: number
  onShowDecks: () => void
  welcomeNote?: string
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

function greetingLine(
  welcomeNote: string,
  totalDue: number,
  totalNew: number,
  totalMinutes: number
): string {
  if (welcomeNote) {
    return welcomeNote
  }
  if (totalDue > 0) {
    const reviews = `review${totalDue === 1 ? '' : 's'}`
    const minutes = `minute${totalMinutes === 1 ? '' : 's'}`
    return `${formatCount(totalDue)} ${reviews} waiting. That’s about ${totalMinutes} ${minutes}.`
  }
  if (totalNew > 0) {
    return 'The water’s calm. A good time to learn something new.'
  }
  return 'The water’s calm. Nothing is due right now.'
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

/** "~3 min" as a guess, or "up to 5 min" when a session timer will end it. */
function reviewLength(due: number, sessionMinutes: SessionMinutes): string {
  return sessionMinutes > 0
    ? `up to ${formatSession(sessionMinutes)}`
    : `~${estimateMinutes(due)} min`
}

/** What the Review button says with nothing to review: there may still be something to learn. */
function idleReviewLabel(hasNew: boolean): string {
  return hasNew ? 'Nothing due' : 'All caught up'
}

interface ReviewActionProps {
  dataset: DatasetSummary
  sessionMinutes: SessionMinutes
  reviewLimit: number | undefined
  onReview: (id: string) => void
}

/** Review with a note when the session limit leaves some due for later. */
function ReviewAction({ dataset, sessionMinutes, reviewLimit, onReview }: ReviewActionProps) {
  const due = dataset.due ?? 0
  const hasDue = due > 0
  const batch = reviewBatch(due, reviewLimit)

  return (
    <ReviewCell>
      <Button
        variant={hasDue ? 'primary' : 'secondary'}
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
          idleReviewLabel((dataset.new ?? 0) > 0)
        )}
      </Button>
      {batch < due && (
        <ReviewNote>
          {formatCount(batch)} of {formatCount(due)} due. The rest are next.
        </ReviewNote>
      )}
    </ReviewCell>
  )
}

interface LearnActionProps {
  dataset: DatasetSummary
  highlighted: boolean
  onLesson: (id: string) => void
}

/** Learn new, highlighted only when it is the deck's clear next step. */
function LearnAction({ dataset, highlighted, onLesson }: LearnActionProps) {
  const hasNew = (dataset.new ?? 0) > 0
  const learnCount = nextLessonSize(dataset)

  return (
    <Button
      variant={highlighted ? 'primary' : 'secondary'}
      size="lg"
      icon={<IconLearn size={20} />}
      meta={highlighted ? 'lesson' : undefined}
      onClick={() => onLesson(dataset.id)}
      disabled={!hasNew}
    >
      {hasNew ? `Learn ${learnCount} new` : `No new ${itemNounPlural(dataset.unit)}`}
    </Button>
  )
}

/**
 * Review is always first and Learn second, so neither moves between visits. Only the highlight
 * follows the one clear next step: review what's due, otherwise learn, otherwise rest.
 */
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
  const hasDue = (dataset.due ?? 0) > 0
  const hasNew = (dataset.new ?? 0) > 0

  return (
    <NowActions>
      <ReviewAction
        dataset={dataset}
        sessionMinutes={sessionMinutes}
        reviewLimit={reviewLimit}
        onReview={onReview}
      />
      <LearnAction dataset={dataset} highlighted={!hasDue && hasNew} onLesson={onLesson} />
    </NowActions>
  )
}

interface DeckDetailsProps {
  dataset: DatasetSummary
  open: boolean
  onClose: () => void
  onReview: (id: string) => void
  onOpenReef: () => void
  reviewLimit: number | undefined
}

/** The full deck numbers that moved off the dashboard card. */
function DeckDetails({
  dataset,
  open,
  onClose,
  onReview,
  onOpenReef,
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
          disabled={reef === 0}
          onClick={() => {
            onClose()
            onOpenReef()
          }}
        >
          Reef words
        </Button>
        <Button variant="primary" onClick={() => onReview(dataset.id)} disabled={due === 0}>
          {due > 0 ? `Review ${formatCount(reviewBatch(due, reviewLimit))}` : 'Nothing due'}
        </Button>
      </ModalFooter>
    </Modal>
  )
}

/** The chip that shows the person answers a deck differently from the way the deck itself defaults to. */
function AnswerChip({ mode, deck }: { mode: AnswerMode; deck: DatasetSummary }) {
  if (mode === resolveAnswerMode(deck.answer)) {
    return null
  }
  return mode === 'check' ? (
    <Chip icon={<IconRecall />}>{ANSWER_MODE_LABELS.check}</Chip>
  ) : (
    <Chip icon={<IconType />}>{ANSWER_MODE_LABELS.type}</Chip>
  )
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
  'onLesson' | 'onReview' | 'onDeckSettings' | 'sessionMinutes'
> {
  dataset: DatasetSummary
  reviewLimit: number | undefined
  mode: AnswerMode
  onOpenDetails: () => void
  onOpenReef: () => void
}

function SrsDeck({
  dataset,
  mode,
  sessionMinutes,
  reviewLimit,
  onLesson,
  onReview,
  onDeckSettings,
  onOpenDetails,
  onOpenReef,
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
            <AnswerChip mode={mode} deck={dataset} />
            {formatItems(dataset.total, dataset.unit)}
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
      <MemoryRow
        memory={dataset.memory ?? emptyBands()}
        reef={dataset.reef ?? 0}
        reefAfter={resolveSrsSettings(dataset.srs).reefAfter}
        deckName={dataset.name}
        onOpenReef={(dataset.reef ?? 0) > 0 ? onOpenReef : undefined}
      />
    </Card>
  )
}

/** A practice deck card; `length` is shown only when the deck has its own session length. */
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
            <AnswerChip mode={mode} deck={dataset} />
            {length && <Chip>{length.on ? `Round of ${length.amount}` : 'Endless'}</Chip>}
            {formatItems(dataset.total, dataset.unit)}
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
 * action, then its reef progress, then its memory row ending at the reef.
 * Full numbers live behind the progress tap.
 */
export default function Dashboard({
  datasets,
  onPractice,
  onLesson,
  onReview,
  onChanged,
  answerModeOf,
  sessionMinutes,
  sessionLimitOf,
  customLengthOf,
  onDeckSettings,
  hiddenCount,
  onShowDecks,
  welcomeNote = '',
}: DashboardProps) {
  // The details modal keeps its deck while it plays its exit, so closing never flashes empty.
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const openDetails = (id: string) => {
    setDetailsId(id)
    setDetailsOpen(true)
  }
  // The reef list keeps its deck for the same reason.
  const [reefId, setReefId] = useState<string | null>(null)
  const [reefOpen, setReefOpen] = useState(false)
  const openReef = (id: string) => {
    setReefId(id)
    setReefOpen(true)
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
          <p>{greetingLine(welcomeNote, totalDue, totalNew, totalMinutes)}</p>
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
            onDeckSettings={onDeckSettings}
            onOpenDetails={() => openDetails(dataset.id)}
            onOpenReef={() => openReef(dataset.id)}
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
          onOpenReef={() => openReef(detailsDataset.id)}
          reviewLimit={sessionLimitOf(detailsDataset.id)}
        />
      )}
      <ReefWordsDialog
        deck={datasets.find(dataset => dataset.id === reefId) ?? null}
        open={reefOpen}
        onClose={() => setReefOpen(false)}
        onChanged={onChanged}
      />
    </Dash>
  )
}
