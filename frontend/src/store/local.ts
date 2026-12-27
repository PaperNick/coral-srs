import type { DatasetSource } from '@shared/datasets'
import { gradeCard, toCard } from '@shared/domain'
import { SrsService } from '@shared/service'
import type { ReviewOptions, Store } from '@shared/store'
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
  RateRequest,
  RateResponse,
  ReefResponse,
  ReviewStartResponse,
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
    return this.withService(service => service.stats())
  }

  startLesson(dataset: string): Promise<ItemsResponse> {
    return this.withService(async service => ({
      items: (await service.lessonItems(dataset)).map(toCard),
    }))
  }

  completeLesson(
    dataset: string,
    itemIds: number[],
    knownIds?: number[]
  ): Promise<LessonCompleteResponse> {
    return this.withService(async service => {
      const learned = await service.learnItems(itemIds, dataset, knownIds)
      return { learned }
    })
  }

  startReview(dataset: string, options?: ReviewOptions): Promise<ReviewStartResponse> {
    return this.withService(async service => ({ due: await service.startReview(dataset, options) }))
  }

  rate(itemId: number, request: RateRequest): Promise<RateResponse> {
    return this.withService(service => service.rate(itemId, request))
  }

  getReefWords(dataset: string): Promise<ReefResponse> {
    return this.withService(async service => ({ words: await service.reefWords(dataset) }))
  }

  requeueWord(itemId: number): Promise<void> {
    return this.withService(service => service.requeueWord(itemId))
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
