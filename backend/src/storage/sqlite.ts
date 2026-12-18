import Database from 'better-sqlite3'
import type { InstalledDeck, ItemType, QuestionType, SrsState } from '@shared/types'
import { FSRS_VERSION } from '@shared/fsrs7'
import type { Rating } from '@shared/fsrs7'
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
} from '../../../shared/storage/types'

type DB = Database.Database
type Statement = Database.Statement

interface ItemRow {
  id: number
  dataset: string | null
  type: string
  level: number
  characters: string
  readings: string
  meanings: string | null
  audio: string | null
  item_key: string | null
  srs_state: string
  created_at: number
}

interface FacetRow {
  item_id: number
  dataset: string
  kind: string
  due_at: number
  reviewed_at: number | null
  stability_long: number | null
  stability_short: number | null
  difficulty: number | null
  reps: number
  lapses: number
}

interface DeckRow {
  id: string
  entry: string
  origin: string
  declared_id: string | null
  source: string
  installed_at: number
}

interface ReviewRow {
  id: number
  item_id: number
  dataset: string | null
  question_type: string
  input: string | null
  correct: number
  rating: number | null
  srs_state_after: string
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

interface StateCountRow {
  dataset: string
  srs_state: string
  total: number
}

/** The schema version; kept at 1 during rapid development, with no automatic migrations. */
const SCHEMA_VERSION = 1

// Rows per multi-row INSERT; kept under SQLite's 32766 bound-parameter limit.
const BULK_INSERT_CHUNK = 500

const ITEM_COLUMNS =
  'dataset, type, level, characters, readings, meanings, audio, item_key, srs_state, created_at'

const ITEM_PLACEHOLDERS = '(?,?,?,?,?,?,?,?,?,?)'

/**
 * SQLite implementation of the Storage port.
 *
 * All methods are async to match the port, but better-sqlite3 itself is
 * synchronous, so each call resolves immediately.
 */
export class SqliteStorage implements Storage {
  private readonly db: DB
  // Only internal SQL is cached. The set is bounded by the fixed queries plus
  // the bulk-insert chunk sizes (at most BULK_INSERT_CHUNK variants).
  private readonly statements = new Map<string, Statement>()

  constructor(path: string) {
    this.db = new Database(path)
  }

  async init(): Promise<void> {
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    // Create missing tables only; existing data is never deleted automatically. Delete a
    // local development database by hand when its schema is older than this code.
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        type         TEXT    NOT NULL,
        dataset      TEXT,
        level        INTEGER NOT NULL DEFAULT 1,
        characters   TEXT    NOT NULL,
        readings     TEXT    NOT NULL,
        meanings     TEXT,
        audio        TEXT,
        item_key     TEXT,
        srs_state    TEXT    NOT NULL DEFAULT 'new',
        created_at   INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS facets (
        item_id         INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        kind            TEXT    NOT NULL,
        dataset         TEXT    NOT NULL,
        due_at          INTEGER NOT NULL,
        reviewed_at     INTEGER,
        stability_long  REAL,
        stability_short REAL,
        difficulty      REAL,
        reps            INTEGER NOT NULL DEFAULT 0,
        lapses          INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (item_id, kind)
      );

      CREATE TABLE IF NOT EXISTS installed_decks (
        id          TEXT    PRIMARY KEY,
        entry       TEXT    NOT NULL,
        origin      TEXT    NOT NULL UNIQUE,
        declared_id TEXT,
        source      TEXT    NOT NULL,
        installed_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reviews (
        id                     INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id                INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        dataset                TEXT,
        question_type          TEXT    NOT NULL,
        input                  TEXT,
        correct                INTEGER NOT NULL,
        rating                 INTEGER,
        srs_state_after        TEXT    NOT NULL,
        answered_at            INTEGER NOT NULL,
        fsrs_version           INTEGER NOT NULL DEFAULT 7,
        elapsed_days           REAL,
        interval_ms            INTEGER,
        retrievability         REAL,
        stability_long_before  REAL,
        stability_short_before REAL,
        difficulty_before      REAL,
        stability_long_after   REAL,
        stability_short_after  REAL,
        difficulty_after       REAL
      );

      CREATE INDEX IF NOT EXISTS idx_items_dataset ON items (dataset);
      CREATE INDEX IF NOT EXISTS idx_items_dataset_state_level
        ON items (dataset, srs_state, level, id);
      CREATE INDEX IF NOT EXISTS idx_facets_dataset ON facets (dataset);
      CREATE INDEX IF NOT EXISTS idx_reviews_item ON reviews (item_id);
      CREATE INDEX IF NOT EXISTS idx_reviews_dataset ON reviews (dataset);
    `)
    this.db.pragma(`user_version = ${SCHEMA_VERSION}`)
  }

  async close(): Promise<void> {
    this.statements.clear()
    this.db.close()
  }

  async countItems(dataset: string): Promise<number> {
    const row = this.statement('SELECT COUNT(*) AS n FROM items WHERE dataset = ?').get(
      dataset
    ) as {
      n: number
    }
    return row.n
  }

  async listItems(dataset?: string, options?: ListOptions): Promise<StoredItem[]> {
    const { offset = 0, limit } = options ?? {}
    const afterId = normalizeAfterId(options?.afterId)

    if (afterId !== undefined) {
      return this.listItemsAfter(dataset, afterId, limit)
    }
    if (limit !== undefined || offset > 0) {
      return this.listItemsPage(dataset, limit, offset)
    }
    return this.listItemsAll(dataset)
  }

  async newItems(dataset: string, limit: number): Promise<StoredItem[]> {
    const rows = this.statement(
      `
      SELECT * FROM items
      WHERE dataset = ?
        AND srs_state = 'new'
      ORDER BY level ASC, id ASC
      LIMIT ?
    `
    ).all(dataset, normalizeLimit(limit)) as ItemRow[]
    return rows.map(toStoredItem)
  }

  async datasetStatistics(): Promise<DatasetStatistics[]> {
    const rows = this.statement(
      `SELECT dataset, srs_state, count(*) AS total
       FROM items
       WHERE dataset IS NOT NULL
       GROUP BY dataset, srs_state`
    ).all() as StateCountRow[]

    const byDataset = new Map<string, DatasetStatistics>()
    for (const row of rows) {
      let entry = byDataset.get(row.dataset)
      if (!entry) {
        entry = { dataset: row.dataset, total: 0, newCount: 0, reef: 0 }
        byDataset.set(row.dataset, entry)
      }
      const count = Number(row.total)
      entry.total += count
      if (row.srs_state === 'new') {
        entry.newCount += count
      } else if (row.srs_state === 'reef') {
        entry.reef += count
      }
    }
    return [...byDataset.values()]
  }

  async getItem(id: number): Promise<StoredItem | undefined> {
    const row = this.statement('SELECT * FROM items WHERE id = ?').get(id) as ItemRow | undefined
    return row ? toStoredItem(row) : undefined
  }

  async getItems(ids: number[]): Promise<StoredItem[]> {
    if (ids.length === 0) {
      return []
    }
    const found: StoredItem[] = []
    for (let start = 0; start < ids.length; start += BULK_INSERT_CHUNK) {
      const chunk = ids.slice(start, start + BULK_INSERT_CHUNK)
      const marks = chunk.map(() => '?').join(', ')
      found.push(...this.queryItems(`SELECT * FROM items WHERE id IN (${marks})`, ...chunk))
    }
    return found
  }

  async insertItem(item: NewItem): Promise<number> {
    const info = this.statement(
      `INSERT INTO items (${ITEM_COLUMNS}) VALUES ${ITEM_PLACEHOLDERS}`
    ).run(...itemParams(item))
    return Number(info.lastInsertRowid)
  }

  async insertItems(items: NewItem[]): Promise<number> {
    if (items.length === 0) {
      return 0
    }
    const insert = this.db.transaction((rows: NewItem[]) => this.insertItemsSync(rows))
    return insert(items)
  }

  async replaceDataset(dataset: string, items: NewItem[]): Promise<number> {
    const replace = this.db.transaction(() => {
      this.deleteItemsAndReviewsSync(dataset)
      return this.insertItemsSync(items)
    })
    return replace()
  }

  async updateItem(id: number, patch: ItemPatch): Promise<void> {
    this.applyUpdate(id, patch)
  }

  async updateItems(updates: ItemUpdate[]): Promise<void> {
    if (updates.length === 0) {
      return
    }
    const apply = this.db.transaction((rows: ItemUpdate[]) => {
      for (const row of rows) {
        this.applyUpdate(row.id, row.patch)
      }
    })
    apply(updates)
  }

  async deleteDataset(dataset: string): Promise<void> {
    const remove = this.db.transaction((id: string) => this.deleteDatasetSync(id))
    remove(dataset)
  }

  async listInstalledDecks(): Promise<InstalledDeck[]> {
    const rows = this.statement(
      'SELECT * FROM installed_decks ORDER BY installed_at ASC'
    ).all() as DeckRow[]
    return rows.map(toInstalledDeck)
  }

  async installDeck(deck: InstalledDeck, items: NewItem[]): Promise<void> {
    const install = this.db.transaction(() => {
      this.statement(
        `INSERT INTO installed_decks (id, entry, origin, declared_id, source, installed_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        deck.id,
        JSON.stringify(deck.entry),
        deck.origin,
        deck.declaredId,
        deck.source,
        deck.installedAt
      )
      this.insertItemsSync(items)
    })
    install()
  }

  async updateInstalledDeck(deck: InstalledDeck, change: DeckChange): Promise<void> {
    const update = this.db.transaction(() => {
      this.statement('UPDATE installed_decks SET entry = ? WHERE id = ?').run(
        JSON.stringify(deck.entry),
        deck.id
      )
      const edit = this.statement(
        `UPDATE items
         SET type = ?, level = ?, characters = ?, readings = ?, meanings = ?, audio = ?, item_key = ?
         WHERE id = ? AND dataset = ?`
      )
      for (const { id, content } of change.change) {
        edit.run(
          content.type,
          content.level || 1,
          content.characters,
          JSON.stringify(content.readings || []),
          JSON.stringify(content.meanings || []),
          content.audio || null,
          content.key ?? null,
          id,
          deck.id
        )
      }
      // The reviews of a removed card go with it (ON DELETE CASCADE).
      const drop = this.statement('DELETE FROM items WHERE id = ? AND dataset = ?')
      for (const id of change.remove) {
        drop.run(id, deck.id)
      }
      this.insertItemsSync(change.add)
    })
    update()
  }

  async removeInstalledDeck(id: string): Promise<void> {
    const remove = this.db.transaction(() => {
      this.deleteDatasetSync(id)
      this.statement('DELETE FROM installed_decks WHERE id = ?').run(id)
    })
    remove()
  }

  async listFacets(dataset: string, state: SrsState): Promise<StoredFacet[]> {
    const rows = this.statement(
      `SELECT facets.* FROM facets
       JOIN items ON items.id = facets.item_id
       WHERE facets.dataset = ? AND items.srs_state = ?`
    ).all(dataset, state) as FacetRow[]
    return rows.map(toStoredFacet)
  }

  async getFacets(itemId: number): Promise<StoredFacet[]> {
    const rows = this.statement('SELECT * FROM facets WHERE item_id = ?').all(itemId) as FacetRow[]
    return rows.map(toStoredFacet)
  }

  async saveFacets(facets: StoredFacet[]): Promise<void> {
    if (facets.length === 0) {
      return
    }
    const save = this.db.transaction((rows: StoredFacet[]) => {
      const upsert = this.statement(
        `INSERT OR REPLACE INTO facets
          (item_id, kind, dataset, due_at, reviewed_at, stability_long, stability_short, difficulty, reps, lapses)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      for (const facet of rows) {
        upsert.run(
          facet.item_id,
          facet.kind,
          facet.dataset,
          facet.due_at,
          facet.reviewed_at,
          facet.stability_long,
          facet.stability_short,
          facet.difficulty,
          facet.reps,
          facet.lapses
        )
      }
    })
    save(facets)
  }

  async insertReview(review: NewReview): Promise<void> {
    this.statement(
      `INSERT INTO reviews
        (item_id, dataset, question_type, input, correct, rating, srs_state_after, answered_at,
         fsrs_version, elapsed_days, interval_ms, retrievability, stability_long_before,
         stability_short_before, difficulty_before, stability_long_after, stability_short_after,
         difficulty_after)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      review.item_id,
      review.dataset,
      review.question_type,
      review.input,
      review.correct ? 1 : 0,
      review.rating,
      review.srs_state_after,
      review.answered_at,
      review.fsrs_version ?? FSRS_VERSION,
      review.elapsed_days ?? null,
      review.interval_ms ?? null,
      review.retrievability ?? null,
      review.stability_long_before ?? null,
      review.stability_short_before ?? null,
      review.difficulty_before ?? null,
      review.stability_long_after ?? null,
      review.stability_short_after ?? null,
      review.difficulty_after ?? null
    )
  }

  async listReviews(itemId?: number): Promise<ReviewRecord[]> {
    const rows = (
      itemId === undefined
        ? this.statement('SELECT * FROM reviews ORDER BY id ASC').all()
        : this.statement('SELECT * FROM reviews WHERE item_id = ? ORDER BY id ASC').all(itemId)
    ) as ReviewRow[]
    return rows.map(toReviewRecord)
  }

  async clear(): Promise<void> {
    const clear = this.db.transaction(() => {
      this.statement('DELETE FROM reviews').run()
      this.statement('DELETE FROM facets').run()
      this.statement('DELETE FROM items').run()
      this.statement('DELETE FROM installed_decks').run()
    })
    clear()
  }

  private statement(sql: string): Statement {
    const existing = this.statements.get(sql)
    if (existing) {
      return existing
    }
    const prepared = this.db.prepare(sql)
    this.statements.set(sql, prepared)
    return prepared
  }

  private insertItemsSync(items: NewItem[]): number {
    let inserted = 0
    for (let start = 0; start < items.length; start += BULK_INSERT_CHUNK) {
      const chunk = items.slice(start, start + BULK_INSERT_CHUNK)
      const placeholders = chunk.map(() => ITEM_PLACEHOLDERS).join(', ')
      const params = chunk.flatMap(itemParams)
      this.statement(`INSERT INTO items (${ITEM_COLUMNS}) VALUES ${placeholders}`).run(...params)
      inserted += chunk.length
    }
    return inserted
  }

  private listItemsAll(dataset?: string): StoredItem[] {
    return dataset
      ? this.queryItems('SELECT * FROM items WHERE dataset = ? ORDER BY id ASC', dataset)
      : this.queryItems('SELECT * FROM items ORDER BY id ASC')
  }

  private listItemsAfter(
    dataset: string | undefined,
    afterId: number,
    limit?: number
  ): StoredItem[] {
    const max = limit === undefined ? -1 : normalizeLimit(limit)
    return dataset
      ? this.queryItems(
          'SELECT * FROM items WHERE dataset = ? AND id > ? ORDER BY id ASC LIMIT ?',
          dataset,
          afterId,
          max
        )
      : this.queryItems('SELECT * FROM items WHERE id > ? ORDER BY id ASC LIMIT ?', afterId, max)
  }

  private listItemsPage(
    dataset: string | undefined,
    limit: number | undefined,
    offset: number
  ): StoredItem[] {
    const max = limit === undefined ? -1 : normalizeLimit(limit)
    const start = normalizeOffset(offset)
    return dataset
      ? this.queryItems(
          'SELECT * FROM items WHERE dataset = ? ORDER BY id ASC LIMIT ? OFFSET ?',
          dataset,
          max,
          start
        )
      : this.queryItems('SELECT * FROM items ORDER BY id ASC LIMIT ? OFFSET ?', max, start)
  }

  private queryItems(sql: string, ...params: unknown[]): StoredItem[] {
    return (this.statement(sql).all(...params) as ItemRow[]).map(toStoredItem)
  }

  private deleteItemsAndReviewsSync(dataset: string): void {
    // The item lookup also removes reviews written before dataset was stored.
    this.statement(
      `DELETE FROM reviews
       WHERE dataset = ?
          OR item_id IN (SELECT id FROM items WHERE dataset = ?)`
    ).run(dataset, dataset)
    // Their memories go with them (ON DELETE CASCADE).
    this.statement('DELETE FROM items WHERE dataset = ?').run(dataset)
  }

  private deleteDatasetSync(dataset: string): void {
    this.deleteItemsAndReviewsSync(dataset)
  }

  private applyUpdate(id: number, patch: ItemPatch): void {
    const fields: string[] = []
    const params: unknown[] = []

    if (patch.srs_state !== undefined) {
      fields.push('srs_state = ?')
      params.push(patch.srs_state)
    }
    if (fields.length === 0) {
      return
    }

    this.statement(`UPDATE items SET ${fields.join(', ')} WHERE id = ?`).run(...params, id)
  }
}

function itemParams(item: NewItem): unknown[] {
  return [
    item.dataset,
    item.type,
    item.level || 1,
    item.characters,
    JSON.stringify(item.readings || []),
    JSON.stringify(item.meanings || []),
    item.audio || null,
    item.key ?? null,
    item.srs_state ?? 'new',
    item.created_at,
  ]
}

function toStoredItem(row: ItemRow): StoredItem {
  return {
    id: row.id,
    dataset: row.dataset,
    type: row.type as ItemType,
    level: row.level,
    characters: row.characters,
    readings: parseJsonArray(row.readings),
    meanings: parseJsonArray(row.meanings),
    audio: row.audio,
    key: row.item_key,
    srs_state: row.srs_state as SrsState,
    created_at: row.created_at,
  }
}

function toStoredFacet(row: FacetRow): StoredFacet {
  return {
    item_id: row.item_id,
    dataset: row.dataset,
    kind: row.kind as QuestionType,
    due_at: row.due_at,
    reviewed_at: row.reviewed_at,
    stability_long: row.stability_long,
    stability_short: row.stability_short,
    difficulty: row.difficulty,
    reps: row.reps,
    lapses: row.lapses,
  }
}

function toInstalledDeck(row: DeckRow): InstalledDeck {
  return {
    id: row.id,
    entry: JSON.parse(row.entry) as InstalledDeck['entry'],
    origin: row.origin,
    declaredId: row.declared_id,
    source: row.source as InstalledDeck['source'],
    installedAt: row.installed_at,
  }
}

function toReviewRecord(row: ReviewRow): ReviewRecord {
  return {
    id: row.id,
    item_id: row.item_id,
    dataset: row.dataset,
    question_type: row.question_type as QuestionType,
    input: row.input ?? '',
    correct: row.correct !== 0,
    rating: row.rating as Rating | null,
    srs_state_after: row.srs_state_after as SrsState,
    answered_at: row.answered_at,
    fsrs_version: row.fsrs_version,
    elapsed_days: row.elapsed_days,
    interval_ms: row.interval_ms,
    retrievability: row.retrievability,
    stability_long_before: row.stability_long_before,
    stability_short_before: row.stability_short_before,
    difficulty_before: row.difficulty_before,
    stability_long_after: row.stability_long_after,
    stability_short_after: row.stability_short_after,
    difficulty_after: row.difficulty_after,
  }
}

function parseJsonArray(value: string | null): string[] {
  try {
    const parsed = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}
