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
