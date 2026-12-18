import type { Rating } from '../fsrs7'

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

export type SrsState = 'new' | 'learning' | 'reef'

/**
 * SRS settings for a smart-review deck; every deck is scheduled by FSRS-7. `lessonSize` is the new
 * words per lesson, `desiredRetention` the target recall (0.7 to 0.97), `reefAfter` the interval
 * (such as "60d") from which a memory counts as mature, `parameters` optional 34 FSRS-7 weights
 * (defaults to the app's published weights), and `labels` the names of the new and reef groups.
 */
export interface DatasetSrsConfig {
  lessonSize?: number
  desiredRetention?: number
  reefAfter?: string
  parameters?: number[]
  labels?: {
    new?: string
    reef?: string
  }
}

/** A deck's SRS settings with every default filled in; `reefAfter` is in milliseconds. */
export interface SrsSettings {
  lessonSize: number
  desiredRetention: number
  reefAfter: number
  parameters: readonly number[]
  labels: {
    new: string
    reef: string
  }
}

/**
 * A single entry in `data/datasets.json` (one deck). `schemaVersion` is the deck-file format
 * version (separate from `version`, the content version that bumps when items change);
 * `language` is BCP-47; `unit` labels counts ("words", "characters", "cards"); `srs` is for
 * smart-review decks only; `source` says where the deck came from (registry entries are built
 * in); `origin` is the link an installed deck was added from.
 */
export interface DatasetConfig {
  id: string
  schemaVersion?: number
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

/** The words of a deck by how far away the next review of their weakest memory is. */
export type MemoryBand = 'fresh' | 'growing' | 'strong' | 'rooted'

export type MemoryCounts = Record<MemoryBand, number>

/**
 * A deck summary as returned by `/api/decks`. Counts are in words; `due`
 * is the words with at least one memory due, `dueTomorrow` those that come due within the next
 * day, and `memory` splits the learning words into bands.
 */
export interface DatasetSummary extends DatasetConfig {
  total: number
  new?: number
  learning?: number
  due?: number
  dueTomorrow?: number
  reef?: number
  memory?: MemoryCounts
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

/** How long until the next review for each rating, in milliseconds. */
export type RatingIntervals = Record<Rating, number>

/** One question to ask about a card: a lesson shows it, a practice round asks it. */
export interface LessonStep extends Card {
  question_type: QuestionType
}

/** One memory to ask about a word in a review, with what each rating would schedule. */
export interface ReviewCard extends LessonStep {
  next: RatingIntervals
}

export interface GradeResult {
  correct: boolean
  accepted: string[]
  expectedDisplay: string
}

/** One memory of a word, as shown in its details. Times are epoch milliseconds. */
export interface MemoryInfo {
  kind: QuestionType
  intervalMs: number | null
  reviewedAt: number | null
  reps: number
  lapses: number
}

/** A word that has left the queue, with how each of its memories stands. */
export interface ReefWord extends Card {
  memories: MemoryInfo[]
}
