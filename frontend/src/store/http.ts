import type { ReviewOptions, Store } from '@shared/store'
import type { ListOptions } from '@shared/storage/types'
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

/** Read the `{ error }` body the API sends, when present. */
async function errorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    return typeof body.error === 'string' ? `: ${body.error}` : ''
  } catch {
    return ''
  }
}

/** Perform a fetch and return the parsed JSON, throwing on a non-OK status. */
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options)
  if (!response.ok) {
    const status = `${response.status} ${response.statusText}`.trim()
    throw new Error(`Request failed: ${status} (${path})${await errorDetail(response)}`)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

function deckPath(deckId: string, suffix = ''): string {
  return `/api/decks/${encodeURIComponent(deckId)}${suffix}`
}

function itemPath(itemId: number, suffix = ''): string {
  return `/api/items/${itemId}${suffix}`
}

function queryString(params: URLSearchParams): string {
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Server-mode Store for the Express API; the only module that knows `/api`. */
export class HttpStore implements Store {
  getDatasets(): Promise<DatasetsResponse> {
    return request<DatasetsResponse>('/api/decks')
  }

  startLesson(dataset: string): Promise<ItemsResponse> {
    return request<ItemsResponse>(deckPath(dataset, '/lessons/next'))
  }

  completeLesson(
    dataset: string,
    itemIds: number[],
    knownIds?: number[]
  ): Promise<LessonCompleteResponse> {
    return request<LessonCompleteResponse>(
      deckPath(dataset, '/lessons'),
      jsonRequest('POST', { item_ids: itemIds, known_ids: knownIds })
    )
  }

  startReview(dataset: string, options?: ReviewOptions): Promise<ReviewStartResponse> {
    const params = new URLSearchParams()
    if (options?.limit !== undefined) {
      params.set('limit', String(options.limit))
    }
    if (options?.retention !== undefined) {
      params.set('retention', String(options.retention))
    }
    return request<ReviewStartResponse>(deckPath(dataset, `/review-queue${queryString(params)}`))
  }

  rate(itemId: number, rating: RateRequest): Promise<RateResponse> {
    return request<RateResponse>(itemPath(itemId, '/reviews'), jsonRequest('POST', rating))
  }

  getReefWords(dataset: string): Promise<ReefResponse> {
    return request<ReefResponse>(deckPath(dataset, '/reef'))
  }

  async requeueWord(itemId: number): Promise<void> {
    await request<void>(itemPath(itemId, '/reef'), { method: 'DELETE' })
  }

  getPracticeItems(dataset: string, options?: ListOptions): Promise<ItemsResponse> {
    const params = new URLSearchParams()
    if (options?.afterId !== undefined) {
      params.set('afterId', String(options.afterId))
    }
    if (options?.offset !== undefined) {
      params.set('offset', String(options.offset))
    }
    if (options?.limit !== undefined) {
      params.set('limit', String(options.limit))
    }
    return request<ItemsResponse>(deckPath(dataset, `/items${queryString(params)}`))
  }

  practiceAnswer(
    itemId: number,
    input: string,
    questionType?: QuestionType
  ): Promise<PracticeAnswerResponse> {
    return request<PracticeAnswerResponse>(
      itemPath(itemId, '/practice-answers'),
      jsonRequest('POST', { input, question_type: questionType })
    )
  }

  installDeck(deck: InstallDeckRequest): Promise<InstallDeckResponse> {
    return request<InstallDeckResponse>('/api/decks', jsonRequest('POST', deck))
  }

  updateDeck(id: string, deck: UpdateDeckRequest): Promise<UpdateDeckResponse> {
    return request<UpdateDeckResponse>(deckPath(id), jsonRequest('PATCH', deck))
  }

  async removeDeck(id: string): Promise<void> {
    await request<{ removed: string }>(deckPath(id), { method: 'DELETE' })
  }
}

export function createStore(): Store {
  return new HttpStore()
}
