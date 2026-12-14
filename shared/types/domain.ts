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

export type ItemType = 'character' | 'vocabulary'

export type DatasetMode = 'practice' | 'srs'

export type AnswerMode = 'type' | 'check'

export type AskKind = 'meaning' | 'reading'

export type PracticeFocus = 'both' | AskKind

/** 'self-grade' cards are graded directly by the person. */
export type QuestionType = 'reading' | 'meaning' | 'self-grade'

export type SessionMode = 'lesson' | 'review'

export type Theme = 'dark' | 'light' | 'system'

export type SrsStageColor = 'ink' | 'sea' | 'foam' | 'sun' | 'coral' | 'clay'

export type SrsState = 'new' | 'learning' | 'reef'

export interface SrsStageConfig {
  name: string
  interval: string
  color?: SrsStageColor
}

export interface DatasetSrsConfig {
  lessonSize?: number
  stages?: SrsStageConfig[]
  lapse?: {
    resetTo?: number
    delay?: string
  }
  labels?: {
    new?: string
    reef?: string
  }
}

/**
 * A single entry in `data/datasets.json` (one deck). `language` is BCP-47; `version` bumps when
 * items change; `unit` labels counts ("words", "characters", "cards"); `srs` is for smart-review
 * decks only; `source` says where the deck came from (registry entries are built in); `origin`
 * is the link an installed deck was added from.
 */
export interface DatasetConfig {
  id: string
  name: string
  language: string
  file: string
  mode: DatasetMode
  unit?: string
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
  srs?: DatasetSrsConfig
  source?: DeckSource
  origin?: string
}

/** Where a deck came from: shipped with the app, the community catalog, or a link the person gave. */
export type DeckSource = 'builtin' | 'community' | 'custom'

/**
 * A deck the person added. `entry` is the registry entry as stored; `id` is its local identity on
 * this device, `origin` the link it came from, `declaredId` the id the file itself named.
 */
export interface InstalledDeck {
  id: string
  entry: DatasetConfig
  origin: string
  declaredId: string | null
  source: Exclude<DeckSource, 'builtin'>
  installedAt: number
}

/**
 * A single item as declared in a dataset JSON file (`data/<file>.json`). `key` is stable within the
 * deck so a newer version can find the item again.
 */
export interface DatasetItem {
  type?: ItemType
  key?: string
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

export interface SrsSeedStage {
  name: string
  interval: number
  color?: SrsStageColor
}

export interface SrsSeedConfig {
  stages: readonly SrsSeedStage[]
  lapseResetPosition: number
  lapseDelay: number
  newLabel: string
  reefLabel: string
}

/** Patch for an existing stage; intervals are milliseconds. */
export interface SrsStagePatch {
  name?: string
  interval?: number
  color?: SrsStageColor | null
}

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

export interface ResolvedSrsConfig {
  dataset: string
  stages: SrsStage[]
  lapse: {
    resetTo: number | null
    delay: number
  }
  labels: {
    new: string
    reef: string
  }
  version: number
}

/** How items in a deleted stage should be handled. */
export type SrsStageRemoval =
  { action: 'move'; targetStageId: number } | { action: 'reef' } | { action: 'reset-new' }

export interface SrsStageImpact {
  learning: number
  due: number
}

/** A per-stage count in the dashboard breakdown. `interval` is in milliseconds. */
export interface StageSummary {
  id: number
  stage: number
  name: string
  count: number
  interval?: number
  color?: SrsStageColor
}

/** A dataset summary as returned by `/api/datasets` and `/api/stats`. */
export interface DatasetSummary extends DatasetConfig {
  total: number
  new?: number
  learning?: number
  due?: number
  reef?: number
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

export interface ReviewCard extends Card {
  question_type: QuestionType
}

export interface GradeResult {
  correct: boolean
  accepted: string[]
  expectedDisplay: string
}

export interface ScheduleResult {
  state: SrsState
  stageId: number | null
  stage: number
  stageName: string
  availableAt: number | null
  reef: boolean
}
