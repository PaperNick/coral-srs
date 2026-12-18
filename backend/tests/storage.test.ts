import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import Database from 'better-sqlite3'
import { SqliteStorage } from '../src/storage/sqlite'
import type { NewItem, StoredFacet } from '../../shared/storage/types'

describe('SqliteStorage', () => {
  let storage: SqliteStorage

  beforeEach(async () => {
    storage = new SqliteStorage(':memory:')
    await storage.init()
  })

  afterEach(async () => {
    await storage.close()
  })

  function item(dataset: string, characters: string, overrides: Partial<NewItem> = {}): NewItem {
    return {
      dataset,
      type: 'vocabulary',
      level: 1,
      characters,
      readings: ['ga'],
      meanings: ['go'],
      audio: null,
      srs_state: 'new',
      created_at: 1,
      ...overrides,
    }
  }

  function facet(
    itemId: number,
    dataset: string,
    overrides: Partial<StoredFacet> = {}
  ): StoredFacet {
    return {
      item_id: itemId,
      dataset,
      kind: 'meaning',
      due_at: 100,
      reviewed_at: null,
      stability_long: null,
      stability_short: null,
      difficulty: null,
      reps: 0,
      lapses: 0,
      ...overrides,
    }
  }

  it('round-trips items with decoded readings/meanings', async () => {
    const id = await storage.insertItem(item('korean', '가'))
    const row = await storage.getItem(id)
    assert.ok(row)
    assert.deepEqual(row.readings, ['ga'])
    assert.deepEqual(row.meanings, ['go'])
    assert.equal(row.srs_state, 'new')
  })

  it('counts and filters items by dataset', async () => {
    await storage.insertItems([item('korean', '가'), item('korean', '나'), item('japanese', 'あ')])
    assert.equal(await storage.countItems('korean'), 2)
    assert.deepEqual(
      (await storage.listItems('korean')).map(row => row.characters),
      ['가', '나']
    )
  })

  it('gets several items by id and skips unknown ids', async () => {
    const first = await storage.insertItem(item('korean', '가'))
    const second = await storage.insertItem(item('korean', '나'))
    await storage.insertItem(item('korean', '다'))
    const found = await storage.getItems([second, first, 999])
    assert.deepEqual(found.map(row => row.id).sort(), [first, second].sort())
    assert.deepEqual(await storage.getItems([]), [])
  })

  it('pages dataset items in insertion order', async () => {
    await storage.insertItems([
      item('korean', '가'),
      item('korean', '나'),
      item('korean', '다'),
      item('korean', '라'),
    ])

    assert.deepEqual(
      (await storage.listItems('korean', { offset: 1, limit: 2 })).map(row => row.characters),
      ['나', '다']
    )
    assert.deepEqual(
      (await storage.listItems('korean', { offset: 3 })).map(row => row.characters),
      ['라']
    )
    const all = await storage.listItems('korean')
    assert.deepEqual(
      (await storage.listItems('korean', { afterId: all[1].id, limit: 2 })).map(
        row => row.characters
      ),
      ['다', '라']
    )
    assert.deepEqual(await storage.listItems('korean', { limit: 0 }), [])
  })

  it('updates the SRS state of one or many items', async () => {
    const first = await storage.insertItem(item('korean', '가'))
    const second = await storage.insertItem(item('korean', '나'))
    await storage.updateItem(first, { srs_state: 'learning' })
    await storage.updateItems([{ id: second, patch: { srs_state: 'reef' } }])
    assert.equal((await storage.getItem(first))?.srs_state, 'learning')
    assert.equal((await storage.getItem(second))?.srs_state, 'reef')
  })

  it('lists new items in level order and clamps bad limits', async () => {
    const later = await storage.insertItem(item('korean', '가', { level: 2 }))
    const sooner = await storage.insertItem(item('korean', '나', { level: 1 }))
    await storage.insertItem(item('korean', '다', { srs_state: 'learning' }))

    assert.deepEqual(
      (await storage.newItems('korean', 10)).map(row => row.id),
      [sooner, later]
    )
    assert.deepEqual(await storage.newItems('korean', -1), [])
    assert.deepEqual(await storage.newItems('korean', Number.NaN), [])
  })

  it('counts items by state for each dataset', async () => {
    await storage.insertItem(item('korean', 'new'))
    await storage.insertItem(item('korean', 'learning', { srs_state: 'learning' }))
    await storage.insertItem(item('korean', 'reef', { srs_state: 'reef' }))
    await storage.insertItem(item('japanese', 'other', { srs_state: 'learning' }))

    const stats = await storage.datasetStatistics()
    const korean = stats.find(entry => entry.dataset === 'korean')
    assert.deepEqual(korean, { dataset: 'korean', total: 3, newCount: 1, reef: 1 })
    const japanese = stats.find(entry => entry.dataset === 'japanese')
    assert.deepEqual(japanese, { dataset: 'japanese', total: 1, newCount: 0, reef: 0 })
  })

  describe('memories', () => {
    it('saves and replaces a memory, matched on word and kind', async () => {
      const id = await storage.insertItem(item('korean', '가', { srs_state: 'learning' }))
      await storage.saveFacets([facet(id, 'korean'), facet(id, 'korean', { kind: 'reading' })])
      assert.equal((await storage.getFacets(id)).length, 2)

      await storage.saveFacets([
        facet(id, 'korean', {
          due_at: 500,
          reviewed_at: 400,
          stability_long: 2.5,
          stability_short: 2,
          difficulty: 5,
          reps: 1,
        }),
      ])
      const memories = await storage.getFacets(id)
      assert.equal(memories.length, 2)
      const meaning = memories.find(entry => entry.kind === 'meaning')
      assert.deepEqual(meaning, {
        item_id: id,
        dataset: 'korean',
        kind: 'meaning',
        due_at: 500,
        reviewed_at: 400,
        stability_long: 2.5,
        stability_short: 2,
        difficulty: 5,
        reps: 1,
        lapses: 0,
      })
    })

    it('lists the memories of a dataset by the state of their word', async () => {
      const learning = await storage.insertItem(item('korean', '가', { srs_state: 'learning' }))
      const reef = await storage.insertItem(item('korean', '나', { srs_state: 'reef' }))
      const other = await storage.insertItem(item('japanese', 'あ', { srs_state: 'learning' }))
      await storage.saveFacets([
        facet(learning, 'korean'),
        facet(reef, 'korean'),
        facet(other, 'japanese'),
      ])

      assert.deepEqual(
        (await storage.listFacets('korean', 'learning')).map(entry => entry.item_id),
        [learning]
      )
      assert.deepEqual(
        (await storage.listFacets('korean', 'reef')).map(entry => entry.item_id),
        [reef]
      )
    })

    it('removes memories with their word', async () => {
      const id = await storage.insertItem(item('korean', '가', { srs_state: 'learning' }))
      const keep = await storage.insertItem(item('japanese', 'あ', { srs_state: 'learning' }))
      await storage.saveFacets([facet(id, 'korean'), facet(keep, 'japanese')])

      await storage.deleteDataset('korean')

      assert.deepEqual(await storage.getFacets(id), [])
      assert.equal((await storage.getFacets(keep)).length, 1)
    })
  })

  it('replaces a dataset atomically with its memories and reviews', async () => {
    const oldId = await storage.insertItem(item('korean', 'old', { srs_state: 'learning' }))
    const otherId = await storage.insertItem(item('japanese', 'other'))
    await storage.saveFacets([facet(oldId, 'korean')])
    await storage.insertReview({
      item_id: oldId,
      dataset: 'korean',
      question_type: 'reading',
      input: 'ga',
      correct: true,
      rating: 3,
      srs_state_after: 'learning',
      answered_at: 10,
    })

    const inserted = await storage.replaceDataset('korean', [item('korean', 'new')])

    assert.equal(inserted, 1)
    assert.equal(await storage.countItems('korean'), 1)
    assert.equal(await storage.countItems('japanese'), 1)
    assert.equal((await storage.listReviews()).length, 0)
    assert.deepEqual(await storage.getFacets(oldId), [])
    assert.ok(await storage.getItem(otherId))
    assert.equal((await storage.listItems('korean'))[0].characters, 'new')
  })

  it('rolls back a failed dataset replacement', async () => {
    await storage.insertItem(item('korean', 'old'))
    const invalid = { ...item('korean', 'bad'), characters: null as unknown as string }

    await assert.rejects(() => storage.replaceDataset('korean', [item('korean', 'new'), invalid]))
    assert.deepEqual(
      (await storage.listItems('korean')).map(row => row.characters),
      ['old']
    )
  })

  it('stores reviews with their rating', async () => {
    const id = await storage.insertItem(item('korean', '가'))
    await storage.insertReview({
      item_id: id,
      dataset: 'korean',
      question_type: 'reading',
      input: 'ga',
      correct: true,
      rating: 4,
      srs_state_after: 'learning',
      answered_at: 10,
      fsrs_version: 7,
      elapsed_days: 2.5,
      interval_ms: 86_400_000,
      retrievability: 0.88,
      stability_long_before: 2.3,
      stability_short_before: 1.8,
      difficulty_before: 5.2,
      stability_long_after: 14.4,
      stability_short_after: 11.5,
      difficulty_after: 4.1,
    })
    const reviews = await storage.listReviews(id)
    assert.equal(reviews.length, 1)
    assert.equal(reviews[0].correct, true)
    assert.equal(reviews[0].rating, 4)
    assert.equal(reviews[0].fsrs_version, 7)
    assert.equal(reviews[0].elapsed_days, 2.5)
    assert.equal(reviews[0].interval_ms, 86_400_000)
    assert.equal(reviews[0].retrievability, 0.88)
    assert.equal(reviews[0].stability_long_before, 2.3)
    assert.equal(reviews[0].stability_short_after, 11.5)
    assert.equal(reviews[0].difficulty_after, 4.1)
  })

  it('deletes a dataset and its reviews but leaves other datasets', async () => {
    const korean = await storage.insertItem(item('korean', '가'))
    const japanese = await storage.insertItem(item('japanese', 'あ'))
    await storage.insertReview({
      item_id: korean,
      dataset: 'korean',
      question_type: 'reading',
      input: 'ga',
      correct: true,
      rating: 3,
      srs_state_after: 'new',
      answered_at: 10,
    })

    await storage.deleteDataset('korean')

    assert.equal(await storage.countItems('korean'), 0)
    assert.equal(await storage.countItems('japanese'), 1)
    assert.equal((await storage.listReviews()).length, 0)
    assert.ok(await storage.getItem(japanese))
  })

  it('never drops existing tables or data automatically on init', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'coral-srs-schema-'))
    const file = path.join(dir, 'old.sqlite')
    try {
      const first = new SqliteStorage(file)
      await first.init()
      const id = await first.insertItem(item('korean', '가'))
      await first.saveFacets([facet(id, 'korean')])
      await first.close()

      const old = new Database(file)
      old.exec(`
        CREATE TABLE existing_table (id INTEGER PRIMARY KEY, label TEXT);
        INSERT INTO existing_table (id, label) VALUES (1, 'keep me');
        PRAGMA user_version = 0;
      `)
      old.close()

      const reopened = new SqliteStorage(file)
      await reopened.init()
      assert.equal(await reopened.countItems('korean'), 1)
      assert.equal((await reopened.getFacets(id)).length, 1)
      await reopened.close()

      const check = new Database(file)
      const tables = check
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as Array<{ name: string }>
      check.close()
      assert.ok(tables.some(table => table.name === 'existing_table'))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
