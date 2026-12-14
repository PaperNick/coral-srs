import type {
  InstalledDeck,
  ItemType,
  QuestionType,
  ResolvedSrsConfig,
  SrsSeedConfig,
  SrsStageChanges,
  SrsStageImpact,
  SrsState,
} from '../types'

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
  srs_stage_id: number | null
  available_at: number | null
  created_at: number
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
  srs_state_after: SrsState
  srs_stage_id: number | null
  srs_stage_name: string | null
  answered_at: number
}

/** A review before it has been assigned an internal id. */
export type NewReview = Omit<ReviewRecord, 'id'>

export interface ListOptions {
  offset?: number
  afterId?: number
  limit?: number
}

/** Fields a caller may change after an item exists. */
export type ItemPatch = Partial<Pick<StoredItem, 'srs_state' | 'srs_stage_id' | 'available_at'>>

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

/** Aggregate item counts for one dataset, used by the dashboard. */
export interface DatasetStatistics {
  dataset: string
  total: number
  newCount: number
  reef: number
  due: number
  stageCounts: Map<number, number>
}

/**
 * Persistence port for items and reviews. Methods are async so callers do not depend on how an
 * adapter executes; installing, updating or removing a deck is all-or-nothing across its items,
 * reviews and review steps, and removed cards take their reviews with them.
 */
export interface Storage {
  init(): Promise<void>
  close(): Promise<void>

  countItems(dataset: string): Promise<number>
  listItems(dataset?: string, options?: ListOptions): Promise<StoredItem[]>
  dueItems(dataset: string, now: number, limit: number): Promise<StoredItem[]>
  newItems(dataset: string, limit: number): Promise<StoredItem[]>
  datasetStatistics(now: number): Promise<DatasetStatistics[]>
  getItem(id: number): Promise<StoredItem | undefined>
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

  getSrsConfig(dataset: string): Promise<ResolvedSrsConfig | null>
  seedSrsConfig(dataset: string, seed: SrsSeedConfig): Promise<ResolvedSrsConfig>
  saveSrsStages(dataset: string, changes: SrsStageChanges): Promise<ResolvedSrsConfig>
  srsStageImpact(dataset: string, stageId: number, now: number): Promise<SrsStageImpact>

  insertReview(review: NewReview): Promise<void>
  listReviews(itemId?: number): Promise<ReviewRecord[]>
  clear(): Promise<void>
}
