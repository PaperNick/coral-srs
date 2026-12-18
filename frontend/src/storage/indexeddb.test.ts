import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { IndexedDbStorage } from './indexeddb'
import type { NewItem, StoredFacet } from '@shared/storage/types'

let databaseCounter = 0

describe('IndexedDbStorage', () => {
  let storage: IndexedDbStorage

  beforeEach(async () => {
    storage = new IndexedDbStorage(`coral-srs-test-${databaseCounter++}`)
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
    expect(row?.readings).toEqual(['ga'])
    expect(row?.meanings).toEqual(['go'])
    expect(row?.srs_state).toBe('new')
  })

  it('counts and filters items by dataset', async () => {
    await storage.insertItems([item('korean', '가'), item('korean', '나'), item('japanese', 'あ')])
    expect(await storage.countItems('korean')).toBe(2)
    expect((await storage.listItems('korean')).map(row => row.characters)).toEqual(['가', '나'])
  })

  it('gets several items by id and skips unknown ids', async () => {
    const first = await storage.insertItem(item('korean', '가'))
    const second = await storage.insertItem(item('korean', '나'))
    await storage.insertItem(item('korean', '다'))
    const found = await storage.getItems([second, first, 999])
    expect(found.map(row => row.id).sort()).toEqual([first, second].sort())
    expect(await storage.getItems([])).toEqual([])
  })

  it('pages dataset items in insertion order', async () => {
    await storage.insertItems([
      item('korean', '가'),
      item('korean', '나'),
      item('korean', '다'),
      item('korean', '라'),
    ])

    expect(
      (await storage.listItems('korean', { offset: 1, limit: 2 })).map(row => row.characters)
    ).toEqual(['나', '다'])
    expect((await storage.listItems('korean', { offset: 3 })).map(row => row.characters)).toEqual([
      '라',
    ])
    const all = await storage.listItems('korean')
    expect(
      (await storage.listItems('korean', { afterId: all[1].id, limit: 2 })).map(
        row => row.characters
      )
    ).toEqual(['다', '라'])
    expect(await storage.listItems('korean', { limit: 0 })).toEqual([])
  })

  it('filters limited dataset pages when another dataset comes first', async () => {
    await storage.insertItems([item('japanese', 'あ'), item('korean', '가'), item('korean', '나')])

    expect((await storage.listItems('korean', { limit: 1 })).map(row => row.characters)).toEqual([
      '가',
    ])
    expect(
      (await storage.listItems('korean', { offset: 1, limit: 1 })).map(row => row.characters)
    ).toEqual(['나'])
  })

  it('updates the SRS state of one or many items', async () => {
    const first = await storage.insertItem(item('korean', '가'))
    const second = await storage.insertItem(item('korean', '나'))
    await storage.updateItem(first, { srs_state: 'learning' })
    await storage.updateItems([{ id: second, patch: { srs_state: 'reef' } }])
    expect((await storage.getItem(first))?.srs_state).toBe('learning')
    expect((await storage.getItem(second))?.srs_state).toBe('reef')
  })

  it('lists new items in level order and clamps bad limits', async () => {
    const later = await storage.insertItem(item('korean', '가', { level: 2 }))
    const sooner = await storage.insertItem(item('korean', '나', { level: 1 }))
    await storage.insertItem(item('korean', '다', { srs_state: 'learning' }))

    expect((await storage.newItems('korean', 10)).map(row => row.id)).toEqual([sooner, later])
    expect(await storage.newItems('korean', -1)).toEqual([])
    expect(await storage.newItems('korean', Number.NaN)).toEqual([])
  })

  it('counts items by state for each dataset', async () => {
    await storage.insertItem(item('korean', 'new'))
    await storage.insertItem(item('korean', 'learning', { srs_state: 'learning' }))
    await storage.insertItem(item('korean', 'reef', { srs_state: 'reef' }))
    await storage.insertItem(item('japanese', 'other', { srs_state: 'learning' }))

    const stats = await storage.datasetStatistics()
    expect(stats.find(entry => entry.dataset === 'korean')).toEqual({
      dataset: 'korean',
      total: 3,
      newCount: 1,
      reef: 1,
    })
    expect(stats.find(entry => entry.dataset === 'japanese')).toEqual({
      dataset: 'japanese',
      total: 1,
      newCount: 0,
      reef: 0,
    })
  })

  describe('memories', () => {
    it('saves and replaces a memory, matched on word and kind', async () => {
      const id = await storage.insertItem(item('korean', '가', { srs_state: 'learning' }))
      await storage.saveFacets([facet(id, 'korean'), facet(id, 'korean', { kind: 'reading' })])
      expect(await storage.getFacets(id)).toHaveLength(2)

      const reviewed = facet(id, 'korean', {
        due_at: 500,
        reviewed_at: 400,
        stability_long: 2.5,
        stability_short: 2,
        difficulty: 5,
        reps: 1,
      })
      await storage.saveFacets([reviewed])

      const memories = await storage.getFacets(id)
      expect(memories).toHaveLength(2)
      expect(memories.find(entry => entry.kind === 'meaning')).toEqual(reviewed)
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

      expect((await storage.listFacets('korean', 'learning')).map(entry => entry.item_id)).toEqual([
        learning,
      ])
      expect((await storage.listFacets('korean', 'reef')).map(entry => entry.item_id)).toEqual([
        reef,
      ])
    })

    it('removes memories with their word', async () => {
      const id = await storage.insertItem(item('korean', '가', { srs_state: 'learning' }))
      const keep = await storage.insertItem(item('japanese', 'あ', { srs_state: 'learning' }))
      await storage.saveFacets([facet(id, 'korean'), facet(keep, 'japanese')])

      await storage.deleteDataset('korean')

      expect(await storage.getFacets(id)).toEqual([])
      expect(await storage.getFacets(keep)).toHaveLength(1)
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

    expect(inserted).toBe(1)
    expect(await storage.countItems('korean')).toBe(1)
    expect(await storage.countItems('japanese')).toBe(1)
    expect(await storage.listReviews()).toHaveLength(0)
    expect(await storage.getFacets(oldId)).toEqual([])
    expect(await storage.getItem(otherId)).toBeTruthy()
    expect((await storage.listItems('korean'))[0].characters).toBe('new')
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
    expect(reviews).toHaveLength(1)
    expect(reviews[0]).toMatchObject({
      correct: true,
      rating: 4,
      fsrs_version: 7,
      elapsed_days: 2.5,
      interval_ms: 86_400_000,
      retrievability: 0.88,
      stability_long_before: 2.3,
      stability_short_after: 11.5,
      difficulty_after: 4.1,
    })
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

    expect(await storage.countItems('korean')).toBe(0)
    expect(await storage.countItems('japanese')).toBe(1)
    expect(await storage.listReviews()).toHaveLength(0)
    expect(await storage.getItem(japanese)).toBeTruthy()
  })

  it('stores an added deck with its items, and removes it with everything about it', async () => {
    const deck = {
      id: 'mandarin',
      entry: {
        id: 'mandarin',
        name: 'Mandarin',
        language: 'zh',
        file: 'https://example.org/m.json',
        mode: 'srs' as const,
      },
      origin: 'https://example.org/m.json',
      declaredId: 'zh-mandarin',
      source: 'custom' as const,
      installedAt: 5,
    }
    await storage.installDeck(deck, [
      { ...item('mandarin', '你', { srs_state: 'learning' }), key: 'ni' },
      { ...item('mandarin', '好'), key: null },
    ])

    expect(await storage.listInstalledDecks()).toEqual([deck])
    const items = await storage.listItems('mandarin')
    expect(items.map(row => row.key)).toEqual(['ni', null])
    await storage.saveFacets([facet(items[0].id, 'mandarin')])

    await storage.removeInstalledDeck('mandarin')

    expect(await storage.listInstalledDecks()).toEqual([])
    expect(await storage.countItems('mandarin')).toBe(0)
    expect(await storage.listFacets('mandarin', 'learning')).toEqual([])
  })

  it('updates an added deck: edits cards in place, adds new ones, and removes dropped ones with their reviews', async () => {
    const entry = { id: 'u', name: 'U', language: 'zh', file: 'x', mode: 'practice' as const }
    const deck = {
      id: 'u',
      entry,
      origin: 'https://example.org/u.json',
      declaredId: null,
      source: 'custom' as const,
      installedAt: 1,
    }
    await storage.installDeck(deck, [
      { ...item('u', 'a'), key: 'a' },
      { ...item('u', 'b'), key: 'b' },
      { ...item('u', 'c'), key: 'c' },
    ])
    const [a, b, c] = await storage.listItems('u')
    await storage.updateItem(b.id, { srs_state: 'reef' })
    await storage.saveFacets([facet(a.id, 'u'), facet(b.id, 'u')])
    for (const row of [a, b]) {
      await storage.insertReview({
        item_id: row.id,
        dataset: 'u',
        question_type: 'meaning',
        input: 'x',
        correct: true,
        rating: 3,
        srs_state_after: 'new',
        answered_at: 1,
      })
    }

    await storage.updateInstalledDeck(
      { ...deck, entry: { ...entry, version: 2 } },
      {
        add: [{ ...item('u', 'd'), key: 'd' }],
        change: [
          {
            id: b.id,
            content: {
              type: 'vocabulary',
              level: 1,
              characters: 'B2',
              readings: ['bee'],
              meanings: ['two'],
              audio: null,
              key: 'b',
            },
          },
        ],
        remove: [a.id],
      }
    )

    const rows = await storage.listItems('u')
    expect(rows.map(row => [row.key, row.characters, row.srs_state])).toEqual([
      ['b', 'B2', 'reef'],
      ['c', c.characters, 'new'],
      ['d', 'd', 'new'],
    ])
    expect((await storage.listReviews()).map(review => review.item_id)).toEqual([b.id])
    expect(await storage.getFacets(a.id)).toEqual([])
    expect((await storage.getFacets(b.id)).length).toBe(1)
    expect((await storage.listInstalledDecks())[0].entry.version).toBe(2)
  })

  it('leaves another deck cards and reviews alone when an update names their ids', async () => {
    const makeDeck = (id: string, origin: string) => ({
      id,
      entry: { id, name: id, language: 'zh', file: 'x', mode: 'practice' as const },
      origin,
      declaredId: null,
      source: 'custom' as const,
      installedAt: 1,
    })
    await storage.installDeck(makeDeck('u', 'https://example.org/u.json'), [
      { ...item('u', 'a'), key: 'a' },
    ])
    await storage.installDeck(makeDeck('v', 'https://example.org/v.json'), [
      { ...item('v', 'b'), key: 'b' },
    ])
    const [other] = await storage.listItems('v')
    await storage.insertReview({
      item_id: other.id,
      dataset: 'v',
      question_type: 'meaning',
      input: 'x',
      correct: true,
      rating: 3,
      srs_state_after: 'new',
      answered_at: 1,
    })

    await storage.updateInstalledDeck(makeDeck('u', 'https://example.org/u.json'), {
      add: [],
      change: [],
      remove: [other.id],
    })

    expect(await storage.countItems('v')).toBe(1)
    expect((await storage.listReviews()).map(review => review.item_id)).toEqual([other.id])
  })

  it('adds nothing when a deck with that link is already there', async () => {
    const entry = { id: 'a', name: 'A', language: 'zh', file: 'x', mode: 'practice' as const }
    const base = {
      entry,
      origin: 'https://example.org/a.json',
      declaredId: null,
      source: 'custom' as const,
      installedAt: 1,
    }
    await storage.installDeck({ ...base, id: 'a' }, [item('a', 'x')])

    await expect(
      storage.installDeck({ ...base, id: 'b', entry: { ...entry, id: 'b' } }, [item('b', 'y')])
    ).rejects.toBeTruthy()

    expect(await storage.countItems('b')).toBe(0)
    expect((await storage.listInstalledDecks()).map(deck => deck.id)).toEqual(['a'])
  })
})
