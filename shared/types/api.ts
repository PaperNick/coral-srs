/**
 * HTTP request/response payload shapes for the REST API.
 *
 * These describe the JSON bodies exchanged between the backend and the frontend.
 * The backend builds them (in `server.ts`) and the frontend consumes them (in
 * `frontend/src/store/http.ts`), so a shape drift is a compile error on both sides.
 */
import type {
  Card,
  DatasetConfig,
  DatasetItem,
  DatasetSummary,
  ResolvedSrsConfig,
  SrsStageColor,
  SrsStageImpact,
  SrsStageRemoval,
  SrsState,
} from './domain'

/** A list of dataset summaries, returned by `/api/stats` and `/api/datasets`. */
export interface DatasetsResponse {
  datasets: DatasetSummary[]
  warnings?: string[]
}

/** A list of cards, returned by `/api/practice/items` and `/api/lesson/start`. */
export interface ItemsResponse {
  items: Card[]
}

export interface VocabAddResponse {
  id: number
  stats: DatasetsResponse
}

export interface LessonCompleteResponse {
  learned: number
}

export interface ReviewStartResponse {
  due: Card[]
}

/** A review answer's card payload (a card plus the resulting SRS state). */
export interface ReviewAnswerItem extends Card {
  srs_stage: number
  srs_state: SrsState
  srs_stage_id: number | null
  stage_name: string
  reef: boolean
}

export type SrsConfigResponse = ResolvedSrsConfig

/** One step as it should be after saving. A step with an `id` is a stored step; without one it is new. */
export interface SrsStepInput {
  id?: number
  name: string
  interval: string
  color?: SrsStageColor | null
}

/** Save a deck's review steps in one go: `steps` is the whole ladder, in order. */
export interface SrsStepsSaveRequest {
  steps: SrsStepInput[]
  removals?: Record<number, SrsStageRemoval>
}

export interface SrsStageImpactResponse extends SrsStageImpact {
  stageId: number
  stageName: string
}

export interface ReviewAnswerResponse {
  correct: boolean
  expected: string
  item: ReviewAnswerItem
}

export interface ReviewScheduleResponse {
  item: ReviewAnswerItem
}

export interface PracticeAnswerResponse {
  correct: boolean
  accepted: string[]
}

/**
 * Add a deck from a link. `entry` is the registry entry with the local id the person chose;
 * `origin` is the link it came from and `declaredId` the id the file itself named.
 */
export interface InstallDeckRequest {
  entry: DatasetConfig
  items: DatasetItem[]
  origin: string
  declaredId?: string | null
  source?: 'community' | 'custom'
}

export interface InstallDeckResponse {
  dataset: DatasetConfig
}

/**
 * A newer copy of an added deck, read from its link. The person's own choices (name, mode, what to
 * ask) stay; `version`, `description` and `glyph` are taken from the file when it names them.
 * New and changed cards always apply. Cards the file no longer has are `dropped`: kept as they are
 * unless the person chooses to remove them (with their progress). `dryRun` only reports the delta.
 */
export interface UpdateDeckRequest {
  items: DatasetItem[]
  version?: number
  description?: string
  glyph?: string
  dropped?: 'keep' | 'remove'
  dryRun?: boolean
}

/** A card as the person will see it in an update's card lists. */
export interface CardPreview {
  characters: string
  meanings: string[]
  readings: string[]
  audio: string | null
}

/** A card the newer file no longer has, with how far the person got with it. */
export interface DroppedCardPreview extends CardPreview {
  progress: SrsState
}

export type ChangedField = 'characters' | 'type' | 'meanings' | 'readings' | 'level' | 'audio'

/** One thing that differs: the old and the new value, as lists so meanings and readings fit too. */
export interface CardChange {
  field: ChangedField
  before: string[]
  after: string[]
}

/** A card that stays, with what the newer file changes about it. `characters` is the new text. */
export interface ChangedCardPreview extends CardPreview {
  changes: CardChange[]
}

/** Every card an update would add, change or leave behind; only sent when previewing. */
export interface UpdatePreview {
  added: CardPreview[]
  changed: ChangedCardPreview[]
  dropped: DroppedCardPreview[]
}

/**
 * The delta of an update. `available` means applying with this `dropped` choice would change the
 * deck: new or changed cards, a newer version, or dropped cards to remove. `droppedWithProgress`
 * counts dropped cards the person has started learning; `cards` is present when previewing only.
 */
export interface DeckUpdateSummary {
  added: number
  changed: number
  dropped: number
  droppedWithProgress: number
  unchanged: number
  fromVersion: number
  toVersion: number
  available: boolean
  cards?: UpdatePreview
}

export interface UpdateDeckResponse {
  dataset: DatasetConfig
  summary: DeckUpdateSummary
  applied: boolean
}
