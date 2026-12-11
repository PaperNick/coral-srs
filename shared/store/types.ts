import type { ListOptions } from '../storage/types'
import type {
  DatasetsResponse,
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
} from '../types'

/**
 * The contract the UI depends on.
 *
 * Server mode resolves it to `HttpStore` (REST), web mode to `LocalStore`
 * (SrsService + IndexedDB). The UI cannot tell which mode it is running in.
 * `startReview` takes the oldest due cards up to `limit`; `practiceAnswer` grades the
 * reading unless told otherwise.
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
}
