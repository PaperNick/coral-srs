import type { Rating } from '../fsrs7'
import type { InstalledDeck, ItemType, QuestionType, SrsState } from '../types'

/**
 * A persisted item with its array fields already decoded; `key` is stable within its deck when
 * the deck file names one. No storage-specific serialized representation leaks through the port.
 */
export interface StoredItem {
  id: number
  dataset: string | null
  type: ItemType
  level: number
  characters: string
  readings: string[]
  meanings: string[]
  audio: string | null
  key: string | null
  srs_state: SrsState
  created_at: number
}

/**
 * One memory of a learning word (its meaning, its reading, or the whole word when there is nothing
 * to type), scheduled on its own. A memory never reviewed has no `reviewed_at` or stability yet and
 * is due at once. Times are epoch milliseconds; stabilities are in days.
 */
export interface StoredFacet {
  item_id: number
  dataset: string
  kind: QuestionType
  due_at: number
  reviewed_at: number | null
  stability_long: number | null
  stability_short: number | null
  difficulty: number | null
  reps: number
  lapses: number
}

/** An item before it has been assigned an internal id. */
export type NewItem = Omit<StoredItem, 'id' | 'key'> & { key?: string | null }

export interface ReviewRecord {
  id: number
  item_id: number
  dataset: string | null
  question_type: QuestionType
  input: string
  correct: boolean
  rating: Rating | null
  srs_state_after: SrsState
  answered_at: number
  fsrs_version: number
  elapsed_days: number | null
  interval_ms: number | null
  retrievability: number | null
  stability_long_before: number | null
  stability_short_before: number | null
  difficulty_before: number | null
  stability_long_after: number | null
  stability_short_after: number | null
  difficulty_after: number | null
}

export type ReviewSnapshotField =
  | 'fsrs_version'
  | 'elapsed_days'
  | 'interval_ms'
  | 'retrievability'
  | 'stability_long_before'
  | 'stability_short_before'
  | 'difficulty_before'
  | 'stability_long_after'
  | 'stability_short_after'
  | 'difficulty_after'

/** A review before it has been assigned an internal id; snapshot fields default when omitted. */
export type NewReview = Omit<ReviewRecord, 'id' | ReviewSnapshotField> &
  Partial<Pick<ReviewRecord, ReviewSnapshotField>>

export interface ListOptions {
  offset?: number
  afterId?: number
  limit?: number
}

/** Fields a caller may change after an item exists. */
export type ItemPatch = Partial<Pick<StoredItem, 'srs_state'>>

export interface ItemUpdate {
  id: number
  patch: ItemPatch
}

/** The fields of a card that an update can rewrite; its progress is never part of it. */
export type ItemContent = Pick<
  StoredItem,
  'type' | 'level' | 'characters' | 'readings' | 'meanings' | 'audio'
> & { key: string | null }

/** What an update to an added deck does to its cards; progress stays on the cards that remain. */
export interface DeckChange {
  add: NewItem[]
  change: Array<{ id: number; content: ItemContent }>
  remove: number[]
}

/** How many items of one dataset are in each state, used by the dashboard. */
export interface DatasetStatistics {
  dataset: string
  total: number
  newCount: number
  reef: number
}

/**
 * Persistence port for items, their memories and reviews. Methods are async so callers do not
 * depend on how an adapter executes; installing, updating or removing a deck is all-or-nothing
 * across its items, memories and reviews, and removed cards take both with them.
 */
export interface Storage {
  init(): Promise<void>
  close(): Promise<void>

  countItems(dataset: string): Promise<number>
  listItems(dataset?: string, options?: ListOptions): Promise<StoredItem[]>
  newItems(dataset: string, limit: number): Promise<StoredItem[]>
  datasetStatistics(): Promise<DatasetStatistics[]>
  getItem(id: number): Promise<StoredItem | undefined>
  getItems(ids: number[]): Promise<StoredItem[]>
  insertItem(item: NewItem): Promise<number>
  insertItems(items: NewItem[]): Promise<number>
  replaceDataset(dataset: string, items: NewItem[]): Promise<number>
  updateItem(id: number, patch: ItemPatch): Promise<void>
  updateItems(updates: ItemUpdate[]): Promise<void>
  deleteDataset(dataset: string): Promise<void>

  listInstalledDecks(): Promise<InstalledDeck[]>
  installDeck(deck: InstalledDeck, items: NewItem[]): Promise<void>
  updateInstalledDeck(deck: InstalledDeck, change: DeckChange): Promise<void>
  removeInstalledDeck(id: string): Promise<void>

  /** Every memory of the dataset's words that are in the given state (learning or reef). */
  listFacets(dataset: string, state: SrsState): Promise<StoredFacet[]>
  /** The memories of one word. */
  getFacets(itemId: number): Promise<StoredFacet[]>
  /** Insert or replace memories, matched on word and kind. */
  saveFacets(facets: StoredFacet[]): Promise<void>

  insertReview(review: NewReview): Promise<void>
  listReviews(itemId?: number): Promise<ReviewRecord[]>
  clear(): Promise<void>
}
