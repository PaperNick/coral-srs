import type { ListOptions } from '../storage/types'
import type {
  DatasetsResponse,
  InstallDeckRequest,
  InstallDeckResponse,
  ItemsResponse,
  LessonCompleteResponse,
  PracticeAnswerResponse,
  QuestionType,
  ReviewAnswerResponse,
  ReviewScheduleResponse,
  ReviewStartResponse,
  SrsConfigResponse,
  SrsStageImpactResponse,
  SrsStepsSaveRequest,
  UpdateDeckRequest,
  UpdateDeckResponse,
} from '../types'

/**
 * The contract the UI depends on: server mode uses `HttpStore` (REST), web mode uses `LocalStore`
 * (SrsService + IndexedDB). `startReview` takes the oldest due cards up to `limit`;
 * `practiceAnswer` grades the reading unless told otherwise; `installDeck` rejects taken ids or
 * links; `updateDeck` applies a newer copy of an added deck, keeping progress on the cards that
 * stay; `removeDeck` deletes an added deck with its progress and never a built-in.
 */
export interface Store {
  getDatasets(): Promise<DatasetsResponse>
  getStats(): Promise<DatasetsResponse>

  startLesson(dataset: string): Promise<ItemsResponse>
  completeLesson(itemIds: number[]): Promise<LessonCompleteResponse>

  startReview(dataset: string, limit?: number): Promise<ReviewStartResponse>
  reviewAnswer(
    itemId: number,
    input: string,
    questionType: QuestionType,
    recalled?: boolean
  ): Promise<ReviewAnswerResponse>
  reviewSchedule(itemId: number, correct: boolean): Promise<ReviewScheduleResponse>

  getPracticeItems(dataset: string, options?: ListOptions): Promise<ItemsResponse>
  practiceAnswer(
    itemId: number,
    input: string,
    questionType?: QuestionType
  ): Promise<PracticeAnswerResponse>

  getSrsConfig(dataset: string): Promise<SrsConfigResponse>
  saveSrsSteps(dataset: string, request: SrsStepsSaveRequest): Promise<SrsConfigResponse>
  getSrsStageImpact(dataset: string, stageId: number): Promise<SrsStageImpactResponse>

  installDeck(request: InstallDeckRequest): Promise<InstallDeckResponse>
  updateDeck(id: string, request: UpdateDeckRequest): Promise<UpdateDeckResponse>
  removeDeck(id: string): Promise<void>
}
