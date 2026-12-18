import { FSRS_VERSION } from '@shared/fsrs7'
import { normalizeAfterId, normalizeLimit, normalizeOffset } from '@shared/storage'
import type {
  DatasetStatistics,
  DeckChange,
  ItemPatch,
  ItemUpdate,
  ListOptions,
  NewItem,
  NewReview,
  ReviewRecord,
  StoredFacet,
  StoredItem,
  Storage,
} from '@shared/storage/types'
import type { InstalledDeck, QuestionType, SrsState } from '@shared/types'

/** The store version; kept at 1 during rapid development, with no automatic migrations. */
const DB_VERSION = 1
const ITEMS = 'items'
const FACETS = 'facets'
const REVIEWS = 'reviews'
const DECKS = 'decks'

const DATASET_INDEX = 'dataset'
const DATASET_ID_INDEX = 'dataset_id'
const DATASET_STATE_LEVEL_INDEX = 'dataset_state_level'
const DECK_ORIGIN_INDEX = 'origin'
const ITEM_ID_INDEX = 'item_id'

/** Item reads issued per batch during bulk updates. */
const UPDATE_READ_BATCH = 200

function requestDone<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

/** Collect up to `limit` matching cursor values, skipping `offset` matches. */
function collectCursor<T>(
  request: IDBRequest<IDBCursorWithValue | null>,
  limit: number,
  accept: (value: T) => boolean = () => true,
  offset = 0
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const values: T[] = []
    let skipped = 0
    request.onerror = () => reject(request.error ?? new Error('IndexedDB cursor failed'))
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) {
        resolve(values)
        return
      }

      const value = cursor.value as T
      if (accept(value)) {
        if (skipped < offset) {
          skipped += 1
        } else {
          values.push(value)
        }
      }
      if (values.length >= limit) {
        resolve(values)
        return
      }
      cursor.continue()
    }
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed'))
  })
}

/** Abort a transaction without masking the original error. */
function abort(transaction: IDBTransaction): void {
  try {
    transaction.abort()
  } catch {
    // The transaction may already be aborted or complete.
  }
}

/** Build the record inserted for a new item (no id; autoIncrement assigns one). */
function newItemRow(item: NewItem): Omit<StoredItem, 'id'> {
  return {
    dataset: item.dataset ?? null,
    type: item.type,
    level: item.level || 1,
    characters: item.characters,
    readings: Array.isArray(item.readings) ? [...item.readings] : [],
    meanings: Array.isArray(item.meanings) ? [...item.meanings] : [],
    audio: item.audio ?? null,
    key: item.key ?? null,
    srs_state: item.srs_state ?? 'new',
    created_at: item.created_at,
  }
}

function applyPatch(item: StoredItem, patch: ItemPatch): StoredItem {
  return patch.srs_state === undefined ? item : { ...item, srs_state: patch.srs_state }
}

/** IndexedDB Storage adapter for web mode; values stay structured-cloned. */
export class IndexedDbStorage implements Storage {
  private db: IDBDatabase | null = null
  private opening: Promise<void> | null = null

  constructor(private readonly name = 'coral-srs') {}

  async init(): Promise<void> {
    if (this.db) {
      return
    }
    // Reset a failed open so later calls can retry.
    this.opening ??= this.open().catch(error => {
      this.opening = null
      throw error
    })
    await this.opening
  }

  async close(): Promise<void> {
    if (this.opening) {
      await this.opening.catch(() => undefined)
    }
    this.db?.close()
    this.db = null
    this.opening = null
  }

  async countItems(dataset: string): Promise<number> {
    return this.withTransaction('readonly', ITEMS, transaction => {
      const store = transaction.objectStore(ITEMS)
      const datasetIndex = store.index(DATASET_INDEX)
      return requestDone(datasetIndex.count(dataset))
    })
  }

  async listItems(dataset?: string, options?: ListOptions): Promise<StoredItem[]> {
    const offset = normalizeOffset(options?.offset)
    const limit = options?.limit === undefined ? undefined : normalizeLimit(options.limit)
    if (limit === 0) {
      return []
    }

    const afterId = normalizeAfterId(options?.afterId)
    if (afterId !== undefined) {
      return this.withTransaction('readonly', ITEMS, transaction => {
        const store = transaction.objectStore(ITEMS)
        if (dataset === undefined) {
          return collectCursor<StoredItem>(
            store.openCursor(IDBKeyRange.lowerBound(afterId, true)),
            limit ?? Number.POSITIVE_INFINITY
          )
        }
        const index = store.index(DATASET_ID_INDEX)
        const range = IDBKeyRange.bound(
          [dataset, afterId],
          [dataset, Number.POSITIVE_INFINITY],
          true
        )
        return collectCursor<StoredItem>(index.openCursor(range), limit ?? Number.POSITIVE_INFINITY)
      })
    }

    if (offset === 0 && limit === undefined) {
      const rows = await this.withTransaction('readonly', ITEMS, transaction => {
        const store = transaction.objectStore(ITEMS)
        const request =
          dataset === undefined ? store.getAll() : store.index(DATASET_INDEX).getAll(dataset)
        return requestDone(request)
      })
      // getAll returns primary-key order (id); no sort needed.
      return rows as StoredItem[]
    }

    return this.withTransaction('readonly', ITEMS, transaction => {
      const store = transaction.objectStore(ITEMS)
      const source = dataset === undefined ? store : store.index(DATASET_INDEX)
      const query = dataset === undefined ? undefined : IDBKeyRange.only(dataset)
      return collectCursor<StoredItem>(
        source.openCursor(query),
        limit ?? Number.POSITIVE_INFINITY,
        () => true,
        offset
      )
    })
  }

  async newItems(dataset: string, limit: number): Promise<StoredItem[]> {
    const max = normalizeLimit(limit)
    if (max === 0) {
      return []
    }

    // [dataset, state, level] is already sorted by level then id.
    return this.withTransaction('readonly', ITEMS, transaction =>
      collectCursor<StoredItem>(
        transaction
          .objectStore(ITEMS)
          .index(DATASET_STATE_LEVEL_INDEX)
          .openCursor(
            IDBKeyRange.bound(
              [dataset, 'new', Number.NEGATIVE_INFINITY],
              [dataset, 'new', Number.POSITIVE_INFINITY]
            )
          ),
        max
      )
    )
  }

  async datasetStatistics(): Promise<DatasetStatistics[]> {
    return this.withTransaction('readonly', ITEMS, transaction => {
      const store = transaction.objectStore(ITEMS)
      return new Promise<DatasetStatistics[]>((resolve, reject) => {
        const datasets: string[] = []
        const cursorRequest = store.index(DATASET_INDEX).openKeyCursor(null, 'nextunique')
        cursorRequest.onerror = () =>
          reject(cursorRequest.error ?? new Error('IndexedDB cursor failed'))
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result
          if (cursor) {
            if (typeof cursor.key === 'string') {
              datasets.push(cursor.key)
            }
            cursor.continue()
            return
          }
          Promise.all(datasets.map(dataset => this.readDatasetStats(store, dataset))).then(
            resolve,
            reject
          )
        }
      })
    })
  }

  private async readDatasetStats(
    store: IDBObjectStore,
    dataset: string
  ): Promise<DatasetStatistics> {
    const inState = (state: SrsState) =>
      IDBKeyRange.bound(
        [dataset, state, Number.NEGATIVE_INFINITY],
        [dataset, state, Number.POSITIVE_INFINITY]
      )
    const stateLevel = store.index(DATASET_STATE_LEVEL_INDEX)
    const [total, newCount, reef] = await Promise.all([
      requestDone(store.index(DATASET_INDEX).count(dataset)),
      requestDone(stateLevel.count(inState('new'))),
      requestDone(stateLevel.count(inState('reef'))),
    ])
    return { dataset, total, newCount, reef }
  }

  async getItem(id: number): Promise<StoredItem | undefined> {
    const row = await this.withTransaction('readonly', ITEMS, transaction => {
      const store = transaction.objectStore(ITEMS)
      return requestDone(store.get(id))
    })
    return row as StoredItem | undefined
  }

  async getItems(ids: number[]): Promise<StoredItem[]> {
    if (ids.length === 0) {
      return []
    }
    const rows = await this.withTransaction('readonly', ITEMS, transaction => {
      const store = transaction.objectStore(ITEMS)
      return Promise.all(ids.map(id => requestDone(store.get(id))))
    })
    return rows.filter((row): row is StoredItem => row !== undefined)
  }

  async insertItem(item: NewItem): Promise<number> {
    return this.withTransaction('readwrite', ITEMS, async transaction => {
      const store = transaction.objectStore(ITEMS)
      const key = await requestDone(store.add(newItemRow(item)))
      return Number(key)
    })
  }

  async insertItems(items: NewItem[]): Promise<number> {
    if (items.length === 0) {
      return 0
    }

    return this.withTransaction('readwrite', ITEMS, transaction => {
      const store = transaction.objectStore(ITEMS)
      for (const item of items) {
        store.add(newItemRow(item))
      }
      return items.length
    })
  }

  async replaceDataset(dataset: string, items: NewItem[]): Promise<number> {
    return this.withTransaction('readwrite', [ITEMS, FACETS, REVIEWS], async transaction => {
      await this.deleteItemsAndReviewsInTransaction(transaction, dataset)
      const store = transaction.objectStore(ITEMS)
      for (const item of items) {
        store.add(newItemRow(item))
      }
      return items.length
    })
  }

  async updateItem(id: number, patch: ItemPatch): Promise<void> {
    await this.withTransaction('readwrite', ITEMS, async transaction => {
      const store = transaction.objectStore(ITEMS)
      const item = (await requestDone(store.get(id))) as StoredItem | undefined
      if (item) {
        store.put(applyPatch(item, patch))
      }
    })
  }

  async updateItems(updates: ItemUpdate[]): Promise<void> {
    if (updates.length === 0) {
      return
    }

    // Merge duplicate ids first so each item is read and written once.
    const states = new Map<number, SrsState>()
    for (const { id, patch } of updates) {
      if (patch.srs_state !== undefined) {
        states.set(id, patch.srs_state)
      }
    }

    const entries = [...states.entries()]
    if (entries.length === 0) {
      return
    }

    await this.withTransaction('readwrite', ITEMS, async transaction => {
      const store = transaction.objectStore(ITEMS)
      for (let start = 0; start < entries.length; start += UPDATE_READ_BATCH) {
        const batch = entries.slice(start, start + UPDATE_READ_BATCH)
        const requests = batch.map(([id]) => requestDone(store.get(id)))
        const rows = (await Promise.all(requests)) as (StoredItem | undefined)[]

        for (let index = 0; index < batch.length; index++) {
          const item = rows[index]
          if (!item) {
            continue
          }
          if (item.srs_state !== batch[index][1]) {
            store.put({ ...item, srs_state: batch[index][1] })
          }
        }
      }
    })
  }

  async deleteDataset(dataset: string): Promise<void> {
    await this.withTransaction('readwrite', [ITEMS, FACETS, REVIEWS], transaction =>
      this.deleteItemsAndReviewsInTransaction(transaction, dataset)
    )
  }

  async listInstalledDecks(): Promise<InstalledDeck[]> {
    const decks = await this.withTransaction('readonly', DECKS, transaction =>
      requestDone(transaction.objectStore(DECKS).getAll())
    )
    return (decks as InstalledDeck[]).sort((a, b) => a.installedAt - b.installedAt)
  }

  async installDeck(deck: InstalledDeck, items: NewItem[]): Promise<void> {
    await this.withTransaction('readwrite', [DECKS, ITEMS], async transaction => {
      // `add`, not `put`: a deck with this id or link already there is a conflict, not an overwrite.
      await requestDone(transaction.objectStore(DECKS).add(deck))
      const store = transaction.objectStore(ITEMS)
      for (const item of items) {
        store.add(newItemRow(item))
      }
    })
  }

  async updateInstalledDeck(deck: InstalledDeck, change: DeckChange): Promise<void> {
    await this.withTransaction('readwrite', [DECKS, ITEMS, FACETS, REVIEWS], async transaction => {
      transaction.objectStore(DECKS).put(deck)
      const items = transaction.objectStore(ITEMS)
      for (const { id, content } of change.change) {
        const row = (await requestDone(items.get(id))) as StoredItem | undefined
        if (row && row.dataset === deck.id) {
          items.put({
            ...row,
            type: content.type,
            level: content.level || 1,
            characters: content.characters,
            readings: [...(content.readings ?? [])],
            meanings: [...(content.meanings ?? [])],
            audio: content.audio ?? null,
            key: content.key ?? null,
          })
        }
      }
      const reviews = transaction.objectStore(REVIEWS)
      const reviewIndex = reviews.index(ITEM_ID_INDEX)
      const facets = transaction.objectStore(FACETS)
      const facetIndex = facets.index(ITEM_ID_INDEX)
      for (const id of change.remove) {
        const row = (await requestDone(items.get(id))) as StoredItem | undefined
        if (!row || row.dataset !== deck.id) {
          continue
        }
        for (const reviewKey of await requestDone(reviewIndex.getAllKeys(id))) {
          reviews.delete(reviewKey)
        }
        for (const facetKey of await requestDone(facetIndex.getAllKeys(id))) {
          facets.delete(facetKey)
        }
        items.delete(id)
      }
      for (const item of change.add) {
        items.add(newItemRow(item))
      }
    })
  }

  async removeInstalledDeck(id: string): Promise<void> {
    await this.withTransaction('readwrite', [ITEMS, FACETS, REVIEWS, DECKS], async transaction => {
      await this.deleteItemsAndReviewsInTransaction(transaction, id)
      transaction.objectStore(DECKS).delete(id)
    })
  }

  async listFacets(dataset: string, state: SrsState): Promise<StoredFacet[]> {
    return this.withTransaction('readonly', [ITEMS, FACETS], async transaction => {
      const wanted = new Set(
        await requestDone(
          transaction
            .objectStore(ITEMS)
            .index(DATASET_STATE_LEVEL_INDEX)
            .getAllKeys(
              IDBKeyRange.bound(
                [dataset, state, Number.NEGATIVE_INFINITY],
                [dataset, state, Number.POSITIVE_INFINITY]
              )
            )
        )
      )
      const facets = (await requestDone(
        transaction.objectStore(FACETS).index(DATASET_INDEX).getAll(dataset)
      )) as StoredFacet[]
      return facets.filter(facet => wanted.has(facet.item_id))
    })
  }

  async getFacets(itemId: number): Promise<StoredFacet[]> {
    const rows = await this.withTransaction('readonly', FACETS, transaction =>
      requestDone(transaction.objectStore(FACETS).index(ITEM_ID_INDEX).getAll(itemId))
    )
    return rows as StoredFacet[]
  }

  async saveFacets(facets: StoredFacet[]): Promise<void> {
    if (facets.length === 0) {
      return
    }
    await this.withTransaction('readwrite', FACETS, transaction => {
      const store = transaction.objectStore(FACETS)
      for (const facet of facets) {
        store.put({ ...facet })
      }
    })
  }

  async insertReview(review: NewReview): Promise<void> {
    await this.withTransaction('readwrite', REVIEWS, transaction => {
      transaction.objectStore(REVIEWS).add({
        item_id: review.item_id,
        dataset: review.dataset,
        question_type: review.question_type,
        input: review.input,
        correct: review.correct,
        rating: review.rating,
        srs_state_after: review.srs_state_after,
        answered_at: review.answered_at,
        fsrs_version: review.fsrs_version ?? FSRS_VERSION,
        elapsed_days: review.elapsed_days ?? null,
        interval_ms: review.interval_ms ?? null,
        retrievability: review.retrievability ?? null,
        stability_long_before: review.stability_long_before ?? null,
        stability_short_before: review.stability_short_before ?? null,
        difficulty_before: review.difficulty_before ?? null,
        stability_long_after: review.stability_long_after ?? null,
        stability_short_after: review.stability_short_after ?? null,
        difficulty_after: review.difficulty_after ?? null,
      })
    })
  }

  async listReviews(itemId?: number): Promise<ReviewRecord[]> {
    const rows = await this.withTransaction('readonly', REVIEWS, transaction => {
      const store = transaction.objectStore(REVIEWS)
      const request =
        itemId === undefined ? store.getAll() : store.index(ITEM_ID_INDEX).getAll(itemId)
      return requestDone(request)
    })
    // getAll is already in primary-key order.
    return (rows as ReviewRecord[]).map(row => ({
      ...row,
      dataset: row.dataset ?? null,
      question_type: row.question_type as QuestionType,
      input: row.input ?? '',
      correct: Boolean(row.correct),
      rating: row.rating ?? null,
      fsrs_version: row.fsrs_version ?? FSRS_VERSION,
      elapsed_days: row.elapsed_days ?? null,
      interval_ms: row.interval_ms ?? null,
      retrievability: row.retrievability ?? null,
      stability_long_before: row.stability_long_before ?? null,
      stability_short_before: row.stability_short_before ?? null,
      difficulty_before: row.difficulty_before ?? null,
      stability_long_after: row.stability_long_after ?? null,
      stability_short_after: row.stability_short_after ?? null,
      difficulty_after: row.difficulty_after ?? null,
    }))
  }

  async clear(): Promise<void> {
    await this.withTransaction('readwrite', [ITEMS, FACETS, REVIEWS, DECKS], transaction => {
      transaction.objectStore(REVIEWS).clear()
      transaction.objectStore(FACETS).clear()
      transaction.objectStore(ITEMS).clear()
      transaction.objectStore(DECKS).clear()
    })
  }

  /** Run `work` inside one transaction, rolling back when it fails. */
  private async withTransaction<T>(
    mode: IDBTransactionMode,
    storeNames: string | string[],
    work: (transaction: IDBTransaction) => T | Promise<T>
  ): Promise<T> {
    const transaction = this.requireDb().transaction(storeNames, mode)
    const finished = transactionDone(transaction)
    try {
      const result = await work(transaction)
      await finished
      return result
    } catch (error) {
      abort(transaction)
      await finished.catch(() => undefined)
      throw error
    }
  }

  private open(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, DB_VERSION)

      request.onupgradeneeded = () => {
        const db = request.result
        // Create missing stores only; existing data is never deleted automatically. Clear the
        // site's IndexedDB by hand when its schema is older than this code.
        if (!db.objectStoreNames.contains(ITEMS)) {
          const items = db.createObjectStore(ITEMS, { keyPath: 'id', autoIncrement: true })
          items.createIndex(DATASET_INDEX, 'dataset')
          items.createIndex(DATASET_ID_INDEX, ['dataset', 'id'])
          items.createIndex(DATASET_STATE_LEVEL_INDEX, ['dataset', 'srs_state', 'level'])
        }
        if (!db.objectStoreNames.contains(FACETS)) {
          const facets = db.createObjectStore(FACETS, { keyPath: ['item_id', 'kind'] })
          facets.createIndex(DATASET_INDEX, 'dataset')
          facets.createIndex(ITEM_ID_INDEX, 'item_id')
        }
        if (!db.objectStoreNames.contains(REVIEWS)) {
          const reviews = db.createObjectStore(REVIEWS, { keyPath: 'id', autoIncrement: true })
          reviews.createIndex(ITEM_ID_INDEX, 'item_id')
          reviews.createIndex(DATASET_INDEX, 'dataset')
        }
        if (!db.objectStoreNames.contains(DECKS)) {
          const decks = db.createObjectStore(DECKS, { keyPath: 'id' })
          decks.createIndex(DECK_ORIGIN_INDEX, 'origin', { unique: true })
        }
      }

      request.onsuccess = () => {
        this.db = request.result
        this.db.onversionchange = () => {
          this.db?.close()
          this.db = null
          this.opening = null
        }
        resolve()
      }
      request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB'))
      request.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another tab'))
    })
  }

  private async deleteItemsAndReviewsInTransaction(
    transaction: IDBTransaction,
    dataset: string
  ): Promise<void> {
    const items = transaction.objectStore(ITEMS)
    const reviews = transaction.objectStore(REVIEWS)
    const facets = transaction.objectStore(FACETS)
    const reviewIndex = reviews.index(DATASET_INDEX)
    const reviewKeys = await requestDone(reviewIndex.getAllKeys(dataset))
    for (const reviewKey of reviewKeys) {
      reviews.delete(reviewKey)
    }
    for (const facetKey of await requestDone(facets.index(DATASET_INDEX).getAllKeys(dataset))) {
      facets.delete(facetKey)
    }
    const itemIndex = items.index(DATASET_INDEX)
    const itemKeys = await requestDone(itemIndex.getAllKeys(dataset))
    for (const itemKey of itemKeys) {
      items.delete(itemKey)
    }
  }

  private requireDb(): IDBDatabase {
    if (!this.db) {
      throw new Error('IndexedDbStorage.init() must be called before using storage')
    }
    return this.db
  }
}
