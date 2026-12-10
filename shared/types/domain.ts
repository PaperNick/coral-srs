/**
 * Shared domain types for Coral SRS.
 *
 * These describe the three core concepts the app is built on:
 *   - datasets (the registry entries that become decks in the UI)
 *   - cards    (the public item shape returned to the client)
 *   - items    (the full database row behind each card)
 *
 * Only types live here; there are no runtime exports, so importing them is
 * free in both the backend and the frontend.
 */

/** The kind of content an item represents. */
export type ItemType = 'character' | 'vocabulary'

/** How a deck behaves: endless practice, or stage-based spaced repetition. */
export type DatasetMode = 'practice' | 'srs'

/** How an answer is given: typed in, or checked by the person themselves. */
export type AnswerMode = 'type' | 'check'

/** What a deck asks about an item. */
export type AskKind = 'meaning' | 'reading'

/** Cards in a practice round: no end, every card in the deck, or a fixed count. */
export type PracticeLength = 'endless' | 'all' | number

/** The question forms a review can ask. 'self-grade' cards are graded by the user (accept/reject). */
export type QuestionType = 'reading' | 'meaning' | 'self-grade'

/** A session mode selected from the dashboard. */
export type SessionMode = 'lesson' | 'review'

/** The UI color theme. */
export type Theme = 'dark' | 'light' | 'system'

/** Predefined color for an SRS stage in the dashboard. */
export type SrsStageColor = 'purple' | 'blue' | 'teal' | 'gold' | 'orange' | 'red'

/** Lifecycle state of an item in an SRS dataset. */
export type SrsState = 'new' | 'learning' | 'burned'

/** One stage as declared in a dataset's `srs.stages` array. */
export interface SrsStageConfig {
  name: string
  interval: string
  color?: SrsStageColor
}

/** Optional per-dataset SRS configuration used to seed the database. */
export interface DatasetSrsConfig {
  /** New words per lesson. */
  lessonSize?: number
  stages?: SrsStageConfig[]
  lapse?: {
    resetTo?: number
    delay?: string
  }
  labels?: {
    new?: string
    burned?: string
  }
}

/** A single entry in `data/datasets.json` (one deck). */
export interface DatasetConfig {
  id: string
  name: string
  /** BCP-47 tag: `ko`, `ja`, `zh-Hans`. */
  language: string
  file: string
  mode: DatasetMode
  type: ItemType
  /** Bumped whenever the deck's items change. */
  version?: number
  description?: string
  display?: {
    glyph?: string
  }
  answer?: {
    default?: AnswerMode
    allowed?: AnswerMode[]
  }
  ask?: AskKind[]
  /** Practice decks only. */
  practice?: {
    length?: PracticeLength
    lengths?: Array<'all' | number>
  }
  /** Smart-review decks only. */
  srs?: DatasetSrsConfig
}

/** A single item as declared in a dataset JSON file (`data/<file>.json`). */
export interface DatasetItem {
  type: ItemType
  characters: string
  meanings?: string[]
  readings: string[]
  level: number
  audio: string | null
}

/** A persisted SRS stage with stable identity; `interval` is milliseconds. */
export interface SrsStage {
  id: number
  position: number
  name: string
  interval: number
  color?: SrsStageColor
}

/** One resolved stage used when seeding a dataset's SRS config. */
export interface SrsSeedStage {
  name: string
  interval: number
  color?: SrsStageColor
}

/** Seed data used the first time a dataset's SRS config is persisted. */
export interface SrsSeedConfig {
  stages: readonly SrsSeedStage[]
  lapseResetPosition: number
  lapseDelay: number
  newLabel: string
  burnedLabel: string
}

/** Patch for an existing stage; intervals are milliseconds. */
export interface SrsStagePatch {
  name?: string
  interval?: number
  color?: SrsStageColor | null
}

/** Input for a new stage appended to the end of a dataset's ladder. */
export interface SrsStageInput {
  name: string
  interval: number
  color?: SrsStageColor
}

/** Validated stage changes applied as one storage transaction. */
export interface SrsStageChanges {
  add: SrsStageInput[]
  update: Array<{ id: number; patch: SrsStagePatch }>
  remove: Array<{ id: number; removal: SrsStageRemoval }>
}

/** A resolved dataset SRS configuration read from storage. */
export interface ResolvedSrsConfig {
  dataset: string
  stages: SrsStage[]
  lapse: {
    resetTo: number | null
    delay: number
  }
  labels: {
    new: string
    burned: string
  }
  version: number
}

/** How items in a deleted stage should be handled. */
export type SrsStageRemoval =
  { action: 'move'; targetStageId: number } | { action: 'burn' } | { action: 'reset-new' }

/** Counts shown before deleting a stage. */
export interface SrsStageImpact {
  learning: number
  due: number
}

/** A per-stage count in the dashboard breakdown. */
export interface StageSummary {
  id: number
  stage: number
  name: string
  count: number
  /** Stage interval in milliseconds, for compact labels such as "1h" or "20d". */
  interval?: number
  color?: SrsStageColor
}

/** A dataset summary as returned by `/api/datasets` and `/api/stats`. */
export interface DatasetSummary extends DatasetConfig {
  total: number
  new?: number
  learning?: number
  due?: number
  burned?: number
  stages?: StageSummary[]
}

/** The public card shape returned to the client (no internal SRS fields). */
export interface Card {
  id: number
  type: ItemType
  level: number
  characters: string
  readings: string[]
  meanings: string[]
  audio: string | null
}

/** A review card: a card plus the question to ask for it. */
export interface ReviewCard extends Card {
  question_type: QuestionType
}

/** The result of grading a reading/meaning answer. */
export interface GradeResult {
  correct: boolean
  accepted: string[]
  expectedDisplay: string
}

/** The SRS scheduling result produced after a review answer. */
export interface ScheduleResult {
  state: SrsState
  stageId: number | null
  stage: number
  stageName: string
  availableAt: number | null
  burned: boolean
}
