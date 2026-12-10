import { Fragment, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { DEFAULT_LESSON_SIZE, formatDuration as formatInterval } from '@shared/domain'
import type { AnswerMode, DatasetSummary } from '@shared/types'
import { languageGlyph, languageName } from '../lang'
import type { SessionMinutes } from '../timer'
import {
  DeckHead,
  DeckProgress,
  Legend,
  LanguageHeader,
  NowActions,
  ReefHero,
  StepBuckets,
} from './deck'
import type { BucketSpec } from './deck'
import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  IconDeckSettings,
  IconEdit,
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

interface DashboardProps {
  datasets: DatasetSummary[] | null
  onPractice: (id: string) => void
  onLesson: (id: string) => void
  onReview: (id: string) => void
  onEditStages: (id: string) => void
  /** How a deck is answered now, for the chip on its card. */
  answerModeOf: (deck: DatasetSummary) => AnswerMode
  /** The session timer, in minutes; 0 is off. With a timer the Review button says how long it runs. */
  sessionMinutes: SessionMinutes
  onDeckSettings: (id: string) => void
}

const countFormat = new Intl.NumberFormat('en')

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

/** 0-100 reef share of all words in the deck. */
function reefPercent(dataset: DatasetSummary): number {
  return dataset.total ? Math.round(((dataset.burned ?? 0) / dataset.total) * 100) : 0
}

function deckGlyph(dataset: DatasetSummary): string {
  return dataset.display?.glyph ?? languageGlyph(dataset.language)
}

function bucketsOf(dataset: DatasetSummary): BucketSpec[] {
  return (dataset.stages ?? []).map(stage => ({
    id: stage.id,
    count: stage.count,
    label: stage.interval ? formatInterval(stage.interval) : stage.name,
    color: stage.color,
  }))
}

/** "~3 min" as a guess, or "up to 5 min" when a session timer will end it. */
function reviewLength(due: number, sessionMinutes: SessionMinutes): string {
  return sessionMinutes > 0 ? `up to ${sessionMinutes} min` : `~${estimateMinutes(due)} min`
}

/** The one clear next step: review first, otherwise learn, otherwise rest. */
function DeckActions({
  dataset,
  sessionMinutes,
  onLesson,
  onReview,
}: Pick<DashboardProps, 'onLesson' | 'onReview' | 'sessionMinutes'> & { dataset: DatasetSummary }) {
  const due = dataset.due ?? 0
  const newCount = dataset.new ?? 0
  const learnCount = Math.min(dataset.srs?.lessonSize ?? DEFAULT_LESSON_SIZE, newCount)

  const hasDue = due > 0
  const hasNew = newCount > 0

  const review = (
    <Button
      variant="primary"
      size="lg"
      icon={<IconReview size={26} />}
      meta={hasDue ? reviewLength(due, sessionMinutes) : undefined}
      onClick={() => onReview(dataset.id)}
      disabled={!hasDue}
    >
      {hasDue ? (
        <>
          Review <Count>{countFormat.format(due)}</Count>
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
      {hasDue || !hasNew ? review : learn}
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
}

/** The full deck numbers that moved off the dashboard card. */
function DeckDetails({ dataset, open, onClose, onReview, onEditStages }: DeckDetailsProps) {
  const reef = dataset.burned ?? 0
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
          { color: 'var(--paint-sun)', label: `Reef ${countFormat.format(reef)}` },
          { color: 'var(--paint-coral)', label: `Learning ${countFormat.format(learning)}` },
          { color: 'var(--color-border)', label: `New ${countFormat.format(newCount)}` },
        ]}
      />
      <Tiles>
        <StatTile value={countFormat.format(newCount)} label="New" />
        <StatTile value={countFormat.format(learning)} label="Learning" />
        <StatTile value={countFormat.format(due)} label="Due now" tone="due" />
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
          {due > 0 ? `Review ${countFormat.format(due)}` : 'Nothing due'}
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
  mode: AnswerMode
  onOpenDetails: () => void
}

function SrsDeck({
  dataset,
  mode,
  sessionMinutes,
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
            {countFormat.format(dataset.total)} {itemNoun(dataset)}
          </>
        }
        actions={<SettingsButton onClick={() => onDeckSettings(dataset.id)} />}
        inlineActions
      />
      <DeckActions
        dataset={dataset}
        sessionMinutes={sessionMinutes}
        onLesson={onLesson}
        onReview={onReview}
      />
      <DeckProgress
        deckName={dataset.name}
        total={dataset.total}
        reef={dataset.burned ?? 0}
        learning={dataset.learning ?? 0}
        growKey={`card:${dataset.id}`}
        onOpen={onOpenDetails}
      />
      <Gap />
      <StepBuckets
        buckets={bucketsOf(dataset)}
        reef={dataset.burned ?? 0}
        deckName={dataset.name}
        onEdit={() => onEditStages(dataset.id)}
      />
    </Card>
  )
}

function PracticeDeck({
  dataset,
  mode,
  compact,
  onPractice,
  onDeckSettings,
}: {
  dataset: DatasetSummary
  mode: AnswerMode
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
            {countFormat.format(dataset.total)} {itemNoun(dataset)}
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
  onDeckSettings,
}: DashboardProps) {
  // The details modal keeps its deck while it plays its exit, so closing never flashes empty.
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const openDetails = (id: string) => {
    setDetailsId(id)
    setDetailsOpen(true)
  }

  const groups = useMemo(() => {
    const byLanguage = new Map<string, DatasetSummary[]>()
    for (const dataset of datasets ?? []) {
      const key = dataset.language || 'other'
      const group = byLanguage.get(key)
      if (group) {
        group.push(dataset)
      } else {
        byLanguage.set(key, [dataset])
      }
    }
    return [...byLanguage.entries()]
  }, [datasets])

  if (!datasets) {
    return <Loading label="Loading your reef…" />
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
  const totalMinutes = estimateMinutes(totalDue)
  const detailsDataset = datasets.find(dataset => dataset.id === detailsId)

  return (
    <Dash>
      <Greet>
        <div>
          <h1>{greeting(new Date())}</h1>
          {totalDue > 0 ? (
            <p>
              {countFormat.format(totalDue)} review{totalDue === 1 ? '' : 's'} waiting. That’s about{' '}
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
        />
      )}
    </Dash>
  )
}
