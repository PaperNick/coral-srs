import { describe, it, before, beforeEach, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import type { DatasetConfig, DatasetSummary, ItemType } from '@shared/types'
import { DEFAULT_LESSON_SIZE } from '../../shared/domain/srs'
import * as grading from '../../shared/domain/grading'
import { FsDatasetSource } from '../src/datasets/fs-source'
import { SqliteStorage } from '../src/storage/sqlite'
import { SrsService } from '../../shared/service/srs-service'

const TMP_DB = path.join(os.tmpdir(), `srs-db-${process.pid}-${Date.now()}.sqlite`)
const DATA_DIR = path.join(import.meta.dirname, '..', '..', 'data')
const TEST_DATASET = 'test-words'

let storage: SqliteStorage
let service: SrsService

before(async () => {
  storage = new SqliteStorage(TMP_DB)
  service = new SrsService(storage, new FsDatasetSource(DATA_DIR))
  await service.init()
})

after(async () => {
  try {
    await service.close()
  } catch (_) {}
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.rmSync(TMP_DB + suffix, { force: true })
    } catch (_) {}
  }
})

beforeEach(async () => {
  await storage.clear()
})

describe('parseReadings', () => {
  it('returns stored readings', () => {
    assert.deepEqual(grading.parseReadings({ readings: ['g', 'k'] }), ['g', 'k'])
  })
  it('returns [] for missing/null readings', () => {
    assert.deepEqual(grading.parseReadings({}), [])
    assert.deepEqual(grading.parseReadings({ readings: null }), [])
  })
})

describe('SrsService.init() seeds the datasets from the datasets.json registry', () => {
  it('seeds every declared dataset (0 if its file is missing)', async () => {
    const datasetsFile = path.join(DATA_DIR, 'datasets.json')
    if (!fs.existsSync(datasetsFile)) {
      // No registry -> no datasets, so nothing to seed.
      assert.equal((await service.datasets()).length, 0)
      return
    }
    await service.init()
    const registry = JSON.parse(fs.readFileSync(datasetsFile, 'utf8')) as DatasetConfig[]
    const summaries = await service.datasets()

    assert.equal(summaries.length, registry.length)
    for (const declared of registry) {
      const summary = summaries.find(s => s.id === declared.id)
      assert.ok(summary, `seeded dataset '${declared.id}'`)
      const file = path.join(DATA_DIR, declared.file)
      const expected = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).length : 0
      assert.equal(summary.total, expected, `total for '${declared.id}'`)
    }
  })
})

describe('item queries', () => {
  function insertRow(
    row: {
      dataset?: string
      type?: ItemType
      level?: number
      characters?: string
      readings?: string[]
      meanings?: string[]
      audio?: string | null
      srsState?: 'new' | 'learning' | 'reef'
    } = {}
  ): Promise<number> {
    const {
      dataset = TEST_DATASET,
      type = 'vocabulary',
      level = 1,
      characters = '가',
      readings = [],
      meanings = [],
      audio = null,
      srsState = 'new',
    } = row
    return storage.insertItem({
      dataset,
      type,
      level,
      characters,
      readings,
      meanings,
      audio,
      srs_state: srsState,
      created_at: Date.now(),
    })
  }

  it('lessonItems returns unlearned items ordered by level then id', async () => {
    await insertRow({ characters: 'ㄱ', level: 3 })
    await insertRow({ characters: 'ㄴ', level: 1 })
    await insertRow({ characters: 'ㄷ', level: 2 })
    await insertRow({ characters: 'ㄹ', level: 1, srsState: 'learning' })

    const rows = await service.lessonItems(TEST_DATASET)
    assert.equal(rows.length, 3)
    assert.ok(rows.every(r => r.srs_state === 'new'))
    // Level 1 (ㄴ) before level 2 (ㄷ) before level 3 (ㄱ)
    assert.deepEqual(
      rows.map(r => r.characters),
      ['ㄴ', 'ㄷ', 'ㄱ']
    )
  })

  it('lessonItems stops at the default lesson size for a deck that does not set one', async () => {
    for (let i = 0; i < 10; i++) {
      await insertRow({ characters: `w${i}`, level: 1 })
    }
    assert.equal((await service.lessonItems(TEST_DATASET)).length, DEFAULT_LESSON_SIZE)
  })

  it("lessonItems stops at the deck's own lesson size", async () => {
    for (let i = 0; i < 10; i++) {
      await insertRow({ characters: `w${i}`, level: 1 })
    }
    const deck = {
      id: TEST_DATASET,
      name: 'Test words',
      language: 'ko',
      file: 'none.json',
      mode: 'srs',
      type: 'vocabulary',
      srs: { lessonSize: 2 },
    }
    const custom = new SrsService(storage, { list: async () => [deck], items: async () => [] })
    assert.equal((await custom.lessonItems(TEST_DATASET)).length, 2)
  })

  it('practiceItems returns all items for a dataset ordered by id', async () => {
    const a = await insertRow({ dataset: 'hangul', type: 'character', characters: 'ㅏ' })
    const b = await insertRow({ dataset: 'hangul', type: 'character', characters: 'ㅓ' })
    await insertRow({ dataset: TEST_DATASET, characters: '가' }) // other dataset => excluded
    const rows = await service.practiceItems('hangul')
    assert.deepEqual(
      rows.map(r => r.id),
      [a, b]
    )
  })
})

describe('addVocab / replaceVocab / stats', () => {
  it('addVocab inserts a new vocabulary row and returns its id', async () => {
    const id = await service.addVocab({
      characters: '가',
      meanings: ['To go'],
      readings: ['ga'],
      level: 2,
      dataset: TEST_DATASET,
    })
    const row = await storage.getItem(id)
    assert.ok(row)
    assert.equal(row.characters, '가')
    assert.deepEqual(grading.parseMeanings(row), ['To go'])
    assert.deepEqual(grading.parseReadings(row), ['ga'])
    assert.equal(row.type, 'vocabulary')
    assert.equal(row.dataset, TEST_DATASET)
    assert.equal(row.srs_state, 'new')
  })

  it('replaceVocab clears old words + reviews and inserts the new list', async () => {
    const oldId = await service.addVocab({
      characters: '가는',
      meanings: ['Old'],
      readings: ['gada'],
      dataset: TEST_DATASET,
    })
    await storage.insertReview({
      item_id: oldId,
      dataset: TEST_DATASET,
      question_type: 'reading',
      input: 'gada',
      correct: true,
      rating: 3,
      srs_state_after: 'new',
      answered_at: Date.now(),
    })

    const n = await service.replaceVocab(
      [
        {
          type: 'vocabulary',
          characters: '갑',
          meanings: ['A'],
          readings: ['gap'],
          level: 1,
          audio: null,
        },
        {
          type: 'vocabulary',
          characters: '만',
          meanings: ['B'],
          readings: ['man'],
          level: 2,
          audio: null,
        },
      ],
      TEST_DATASET
    )
    assert.equal(n, 2)
    const remaining = (await storage.listItems(TEST_DATASET)).length
    const reviews = (await storage.listReviews()).length
    assert.equal(remaining, 2)
    assert.equal(reviews, 0)
  })

  it('datasets/stats report new, learning, due and reef words, and the memory bands', async () => {
    // datasets()/stats() only report configured (registered) datasets, so scope
    // the assertions to a dataset that actually exists in the registry.
    const datasetsFile = path.join(DATA_DIR, 'datasets.json')
    if (!fs.existsSync(datasetsFile)) {
      return
    }
    const registry = JSON.parse(fs.readFileSync(datasetsFile, 'utf8')) as DatasetConfig[]
    const target = registry.find(d => d.mode === 'srs') || registry[0]
    if (!target) {
      return
    }

    const now = Date.now()
    const insert = (chars: string, state: 'new' | 'learning' | 'reef') =>
      storage.insertItem({
        dataset: target.id,
        type: 'vocabulary',
        level: 1,
        characters: chars,
        readings: ['r'],
        meanings: [],
        audio: null,
        srs_state: state,
        created_at: now,
      })
    const memory = (itemId: number, dueAt: number, reviewedAt: number | null) => ({
      item_id: itemId,
      dataset: target.id,
      kind: 'reading' as const,
      due_at: dueAt,
      reviewed_at: reviewedAt,
      stability_long: reviewedAt === null ? null : 1,
      stability_short: reviewedAt === null ? null : 1,
      difficulty: reviewedAt === null ? null : 5,
      reps: reviewedAt === null ? 0 : 1,
      lapses: 0,
    })

    await insert('new1', 'new')
    await insert('new2', 'new')
    const day = 24 * 60 * 60 * 1000
    const fresh = await insert('learn1', 'learning') // never reviewed: due, fresh
    const due = await insert('learn2', 'learning') // reviewed 2 days ago for 2 days: due, growing
    const waiting = await insert('learn3', 'learning') // reviewed now for 40 days: not due, rooted
    const reef = await insert('reef', 'reef')
    await storage.saveFacets([
      memory(fresh, now - 1000, null),
      memory(due, now - 1000, now - 2 * day + 1000),
      memory(waiting, now + 40 * day, now),
      memory(reef, now + 100 * day, now),
    ])

    const s = await service.stats()
    const words = s.datasets.find(d => d.id === target.id) as DatasetSummary
    assert.ok(words, 'stats include the registered dataset')
    assert.equal(words.total, 6)
    assert.equal(words.new, 2)
    assert.equal(words.learning, 3)
    assert.equal(words.reef, 1)
    assert.equal(words.due, 2)
    assert.deepEqual(words.memory, { fresh: 1, growing: 1, strong: 0, rooted: 1 })
  })
})
