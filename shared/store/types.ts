import type { ListOptions } from '../storage/types'
import type {
  DatasetsResponse,
  InstallDeckRequest,
  InstallDeckResponse,
  ItemsResponse,
  LessonCompleteResponse,
  PracticeAnswerResponse,
  QuestionType,
  RateRequest,
  RateResponse,
  ReefResponse,
  ReviewStartResponse,
  UpdateDeckRequest,
  UpdateDeckResponse,
} from '../types'

/** What a review asks: at most `limit` memories, scheduled to the learner's own `retention`. */
export interface ReviewOptions {
  limit?: number
  retention?: number
}

/**
 * The contract the UI depends on: server mode uses `HttpStore` (REST), web mode uses `LocalStore`
 * (SrsService + IndexedDB). `startReview` takes the oldest due memories up to `limit`, with the
 * learner's own `retention` for the deck if they set one; `rate` schedules one memory of a word;
 * `practiceAnswer` grades the reading unless told otherwise, and writes nothing; `installDeck` rejects taken ids or
 * links; `updateDeck` applies a newer copy of an added deck, keeping progress on the cards that
 * stay; `removeDeck` deletes an added deck with its progress and never a built-in.
 */
export interface Store {
  getDatasets(): Promise<DatasetsResponse>

  startLesson(dataset: string): Promise<ItemsResponse>
  completeLesson(
    dataset: string,
    itemIds: number[],
    knownIds?: number[]
  ): Promise<LessonCompleteResponse>

  startReview(dataset: string, options?: ReviewOptions): Promise<ReviewStartResponse>
  rate(itemId: number, request: RateRequest): Promise<RateResponse>

  getReefWords(dataset: string): Promise<ReefResponse>
  requeueWord(itemId: number): Promise<void>

  getPracticeItems(dataset: string, options?: ListOptions): Promise<ItemsResponse>
  practiceAnswer(
    itemId: number,
    input: string,
    questionType?: QuestionType
  ): Promise<PracticeAnswerResponse>

  installDeck(request: InstallDeckRequest): Promise<InstallDeckResponse>
  updateDeck(id: string, request: UpdateDeckRequest): Promise<UpdateDeckResponse>
  removeDeck(id: string): Promise<void>
}
