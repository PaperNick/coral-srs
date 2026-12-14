import type { DatasetSource } from '@shared/datasets'
import { gradeCard, toCard, toReviewItem } from '@shared/domain'
import { SrsService } from '@shared/service'
import type { Store } from '@shared/store'
import { ALL_DUE_LIMIT } from '@shared/storage'
import type { ListOptions, Storage, StoredItem } from '@shared/storage/types'
import type {
  DatasetsResponse,
  InstallDeckRequest,
  InstallDeckResponse,
  UpdateDeckRequest,
  UpdateDeckResponse,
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
} from '@shared/types'
import { BundledDatasetSource } from '../datasets/bundled-source'
import { IndexedDbStorage } from '../storage/indexeddb'

/** Web-mode Store backed by SrsService and IndexedDB. */
export class LocalStore implements Store {
  private readonly service: SrsService
  private ready: Promise<void> | null = null

  constructor(
    storage: Storage = new IndexedDbStorage(),
    source: DatasetSource = new BundledDatasetSource(),
    now: () => number = Date.now
  ) {
    this.service = new SrsService(storage, source, now)
  }

  getDatasets(): Promise<DatasetsResponse> {
    return this.getStats()
  }

  getStats(): Promise<DatasetsResponse> {
    return this.withService(service => service.stats())
  }

  startLesson(dataset: string): Promise<ItemsResponse> {
    return this.withService(async service => ({
      items: (await service.lessonItems(dataset)).map(toCard),
    }))
  }

  completeLesson(itemIds: number[]): Promise<LessonCompleteResponse> {
    return this.withService(async service => {
      const learned = await service.learnItems(itemIds)
      return { learned }
    })
  }

  startReview(dataset: string, limit?: number): Promise<ReviewStartResponse> {
    return this.withService(async service => ({
      due: (await service.dueItems(limit ?? ALL_DUE_LIMIT, dataset)).map(toCard),
    }))
  }

  reviewAnswer(
    itemId: number,
    input: string,
    questionType: QuestionType,
    recalled?: boolean
  ): Promise<ReviewAnswerResponse> {
    return this.withService(async service => {
      const item = await this.requireItem(service, itemId)
      const result = gradeCard(item, input, questionType, recalled)
      await service.recordReview(item, questionType, String(input || ''), result.correct)
      const config = await service.srsConfigFor(item.dataset)
      return {
        correct: result.correct,
        expected: result.expectedDisplay,
        item: toReviewItem(item, config),
      }
    })
  }

  reviewSchedule(itemId: number, correct: boolean): Promise<ReviewScheduleResponse> {
    return this.withService(async service => {
      const item = await this.requireItem(service, itemId)
      const config = await service.srsConfigFor(item.dataset)
      const schedule = await service.scheduleAfterAnswer(item, correct)
      return {
        item: toReviewItem(item, config, schedule),
      }
    })
  }

  getPracticeItems(dataset: string, options?: ListOptions): Promise<ItemsResponse> {
    return this.withService(async service => ({
      items: (await service.practiceItems(dataset, options)).map(toCard),
    }))
  }

  practiceAnswer(
    itemId: number,
    input: string,
    questionType: QuestionType = 'reading'
  ): Promise<PracticeAnswerResponse> {
    return this.withService(async service => {
      const item = await this.requireItem(service, itemId)
      const { correct, accepted } = gradeCard(item, input, questionType)
      return { correct, accepted }
    })
  }

  getSrsConfig(dataset: string): Promise<SrsConfigResponse> {
    return this.withService(service => service.srsConfigFor(dataset))
  }

  saveSrsSteps(dataset: string, request: SrsStepsSaveRequest): Promise<SrsConfigResponse> {
    return this.withService(service => service.saveSrsSteps(dataset, request))
  }

  getSrsStageImpact(dataset: string, stageId: number): Promise<SrsStageImpactResponse> {
    return this.withService(service => service.srsStageImpact(dataset, stageId))
  }

  updateDeck(id: string, request: UpdateDeckRequest): Promise<UpdateDeckResponse> {
    return this.withService(service => service.updateDeck(id, request))
  }

  installDeck(request: InstallDeckRequest): Promise<InstallDeckResponse> {
    return this.withService(async service => ({ dataset: await service.installDeck(request) }))
  }

  removeDeck(id: string): Promise<void> {
    return this.withService(service => service.removeDeck(id))
  }

  /** Open/seeding happens once, on first use, and is shared by all callers. */
  private async withService<T>(use: (service: SrsService) => Promise<T>): Promise<T> {
    if (!this.ready) {
      // Reset a failed init so later calls can retry.
      this.ready = this.service.init().catch(error => {
        this.ready = null
        throw error
      })
    }
    await this.ready
    return use(this.service)
  }

  private async requireItem(service: SrsService, id: number): Promise<StoredItem> {
    const item = await service.getItem(id)
    if (!item) {
      throw new Error('item not found')
    }
    return item
  }
}

export function createStore(): Store {
  return new LocalStore()
}
