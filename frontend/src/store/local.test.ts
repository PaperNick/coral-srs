import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import type { DatasetSource } from '@shared/datasets'
import type { DatasetConfig, DatasetItem } from '@shared/types'
import { IndexedDbStorage } from '../storage/indexeddb'
import { LocalStore } from './local'

const NOW = 1_700_000_000_000

const PRACTICE: DatasetConfig = {
  id: 'hangul',
  name: 'Hangul Alphabet',
  language: 'ko',
  file: 'korean/hangul.json',
  mode: 'practice',
  unit: 'characters',
}

const SRS: DatasetConfig = {
  id: 'korean-words',
  name: 'Korean Words',
  language: 'ko',
  file: 'korean/words.json',
  mode: 'srs',
  unit: 'words',
}

const CUSTOM: DatasetConfig = {
  id: 'custom-srs',
  name: 'Custom SRS',
  language: 'ko',
  file: 'korean/custom.json',
  mode: 'srs',
  unit: 'words',
  srs: { reefAfter: '1d', labels: { reef: 'Done' } },
}

const DECKS: Record<string, DatasetItem[]> = {
  hangul: [
    { type: 'character', characters: 'ㄱ', readings: ['g', 'k'], level: 1, audio: null },
    { type: 'character', characters: 'ㄴ', readings: ['n'], level: 1, audio: null },
  ],
  'korean-words': [
    {
      type: 'vocabulary',
      characters: '가다',
      readings: ['gada'],
      meanings: ['to go'],
      level: 1,
      audio: null,
    },
    {
      type: 'vocabulary',
      characters: '오다',
      readings: ['oda'],
      meanings: ['to come'],
      level: 1,
      audio: null,
    },
  ],
  'custom-srs': [
    {
      type: 'vocabulary',
      characters: '가',
      readings: ['ga'],
      meanings: ['go'],
      level: 1,
      audio: null,
    },
  ],
}

class MemorySource implements DatasetSource {
  async list(): Promise<DatasetConfig[]> {
    return [PRACTICE, SRS, CUSTOM]
  }

  async items(dataset: DatasetConfig): Promise<DatasetItem[]> {
    return DECKS[dataset.id] ?? []
  }
}

let databaseCounter = 0
let storage: IndexedDbStorage | null = null

function newStorage(name?: string): IndexedDbStorage {
  return new IndexedDbStorage(name ?? `coral-srs-local-test-${databaseCounter++}`)
}

afterEach(async () => {
  await storage?.close()
  storage = null
})

describe('LocalStore', () => {
  it('seeds built-in datasets and reports dashboard summaries', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)

    const { datasets } = await store.getDatasets()
    expect(datasets.map(dataset => [dataset.id, dataset.total])).toEqual([
      ['hangul', 2],
      ['korean-words', 2],
      ['custom-srs', 1],
    ])
    expect(datasets.find(dataset => dataset.id === 'korean-words')).toMatchObject({
      new: 2,
      learning: 0,
      due: 0,
      reef: 0,
    })
  })

  it('runs the lesson, review grading, and rating flow without HTTP', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)

    const lesson = await store.startLesson(SRS.id)
    expect(lesson.items.map(item => item.characters)).toEqual(['가다', '오다'])

    const learned = await store.completeLesson(
      SRS.id,
      lesson.items.map(item => item.id)
    )
    expect(learned.learned).toBe(2)

    const review = await store.startReview(SRS.id)
    expect(review.due).toHaveLength(2)
    const [first] = review.due
    expect(first.question_type).toBe('meaning')
    expect(first.next[1]).toBeLessThan(first.next[4])

    // A typed answer is graded without writing anything.
    const graded = await store.practiceAnswer(first.id, 'to go', first.question_type)
    expect(graded.correct).toBe(true)
    expect((await store.getDatasets()).datasets.find(deck => deck.id === SRS.id)).toMatchObject({
      due: 2,
    })

    const rated = await store.rate(first.id, { rating: 3, question_type: first.question_type })
    expect(rated).toMatchObject({ srs_state: 'learning', reef: false })
    expect(rated.intervalMs).toBe(first.next[3])

    const after = await store.getDatasets()
    expect(after.datasets.find(dataset => dataset.id === SRS.id)).toMatchObject({
      learning: 2,
      due: 2,
    })
  })

  it('takes a word into the reef and brings it back', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)

    const lesson = await store.startLesson(CUSTOM.id)
    await store.completeLesson(
      CUSTOM.id,
      lesson.items.map(item => item.id)
    )

    const review = await store.startReview(CUSTOM.id)
    const [word] = review.due
    // Meaning and reading are separate memories, both due now: one is asked at a time.
    const first = await store.rate(word.id, { rating: 4, question_type: word.question_type })
    expect(first.reef).toBe(false)
    const other = word.question_type === 'meaning' ? 'reading' : 'meaning'
    const second = await store.rate(word.id, { rating: 4, question_type: other })
    expect(second).toMatchObject({ srs_state: 'reef', reef: true })

    const { words } = await store.getReefWords(CUSTOM.id)
    expect(words.map(entry => entry.characters)).toEqual(['가'])
    expect(words[0].memories).toHaveLength(2)
    expect((await store.getDatasets()).datasets.find(deck => deck.id === CUSTOM.id)).toMatchObject({
      reef: 1,
      learning: 0,
      due: 0,
    })

    await store.requeueWord(word.id)

    expect((await store.getReefWords(CUSTOM.id)).words).toEqual([])
    expect((await store.getDatasets()).datasets.find(deck => deck.id === CUSTOM.id)).toMatchObject({
      reef: 0,
      learning: 1,
      due: 1,
    })
  })

  it('grades practice answers with the shared domain logic', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)

    const { items } = await store.getPracticeItems(PRACTICE.id)
    const [giyeok] = items

    expect(await store.practiceAnswer(giyeok.id, 'g')).toEqual({
      correct: true,
      accepted: ['g', 'k'],
    })
    expect(await store.practiceAnswer(giyeok.id, 'zzz')).toEqual({
      correct: false,
      accepted: ['g', 'k'],
    })
  })

  it('persists items and reviews across a reopen', async () => {
    const name = `coral-srs-local-reopen-${databaseCounter++}`
    storage = newStorage(name)
    const first = new LocalStore(storage, new MemorySource(), () => NOW)

    const lesson = await first.startLesson(SRS.id)
    await first.completeLesson(
      SRS.id,
      lesson.items.map(item => item.id)
    )
    await first.rate(lesson.items[0].id, { rating: 3, question_type: 'meaning' })
    await storage.close()

    storage = newStorage(name)
    const second = new LocalStore(storage, new MemorySource(), () => NOW)
    const { datasets } = await second.getDatasets()
    expect(datasets.find(dataset => dataset.id === SRS.id)).toMatchObject({
      total: 2,
      learning: 2,
    })
  })
})

describe('LocalStore decks added from a link', () => {
  const ENTRY: DatasetConfig = {
    id: 'mandarin',
    name: 'Mandarin Starter',
    language: 'zh',
    file: 'https://example.org/mandarin.json',
    mode: 'srs',
    unit: 'words',
    ask: ['meaning'],
  }
  const ITEMS: DatasetItem[] = [
    {
      characters: '你好',
      meanings: ['hello'],
      readings: ['nihao'],
      level: 1,
      audio: null,
      key: 'hello',
    },
    { characters: '谢谢', meanings: ['thanks'], readings: ['xiexie'], level: 1, audio: null },
  ]
  const REQUEST = { entry: ENTRY, items: ITEMS, origin: 'https://example.org/mandarin.json' }

  it('adds a deck with its cards, and it survives a restart', async () => {
    const name = `coral-srs-local-test-${databaseCounter++}`
    storage = newStorage(name)
    const store = new LocalStore(storage, new MemorySource(), () => NOW)

    const { dataset } = await store.installDeck(REQUEST)
    expect(dataset).toMatchObject({ id: 'mandarin', source: 'custom', unit: 'words' })

    const { datasets } = await store.getDatasets()
    expect(datasets.find(deck => deck.id === 'mandarin')).toMatchObject({
      total: 2,
      new: 2,
      origin: 'https://example.org/mandarin.json',
    })
    expect(datasets.find(deck => deck.id === 'hangul')?.source).toBe('builtin')
    expect((await store.startLesson('mandarin')).items.map(item => item.characters)).toEqual([
      '你好',
      '谢谢',
    ])

    await storage.close()
    storage = newStorage(name)
    const reopened = new LocalStore(storage, new MemorySource(), () => NOW)
    expect((await reopened.getDatasets()).datasets.map(deck => deck.id)).toContain('mandarin')
  })

  it('refuses an id or a link that is already in use, and a bad deck', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)
    await store.installDeck(REQUEST)

    await expect(
      store.installDeck({ ...REQUEST, origin: 'https://example.org/other.json' })
    ).rejects.toThrow(/already uses the id/)
    await expect(
      store.installDeck({
        ...REQUEST,
        entry: { ...ENTRY, id: 'hangul' },
        origin: 'https://example.org/x',
      })
    ).rejects.toThrow(/already uses the id/)
    await expect(
      store.installDeck({ ...REQUEST, entry: { ...ENTRY, id: 'again' } })
    ).rejects.toThrow(/already added/)
    await expect(
      store.installDeck({
        ...REQUEST,
        entry: { ...ENTRY, id: 'empty' },
        origin: 'https://example.org/e',
        items: [],
      })
    ).rejects.toThrow(/no cards/)

    const { datasets } = await store.getDatasets()
    expect(datasets.map(deck => deck.id)).toEqual([
      'hangul',
      'korean-words',
      'custom-srs',
      'mandarin',
    ])
  })

  it('removes a deck with its progress, and never a built-in one', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)
    await store.installDeck(REQUEST)
    const lesson = await store.startLesson('mandarin')
    await store.completeLesson(
      'mandarin',
      lesson.items.map(item => item.id)
    )
    await store.rate(lesson.items[0].id, { rating: 3, question_type: 'meaning' })

    await store.removeDeck('mandarin')

    expect((await store.getDatasets()).datasets.map(deck => deck.id)).not.toContain('mandarin')
    expect(await storage.countItems('mandarin')).toBe(0)
    expect(await storage.getFacets(lesson.items[0].id)).toEqual([])
    expect(await storage.listInstalledDecks()).toEqual([])
    await expect(store.removeDeck('hangul')).rejects.toThrow(/Built-in decks/)
    await expect(store.removeDeck('nope')).rejects.toThrow(/not found/)

    // The same deck can be added again, starting fresh.
    await store.installDeck(REQUEST)
    expect((await store.startLesson('mandarin')).items).toHaveLength(2)
  })

  it('updates a deck in the browser: new cards come in, progress stays, dropped cards wait for a choice', async () => {
    storage = newStorage()
    const store = new LocalStore(storage, new MemorySource(), () => NOW)
    await store.installDeck(REQUEST)
    const lesson = await store.startLesson('mandarin')
    await store.completeLesson(
      'mandarin',
      lesson.items.map(item => item.id)
    )
    const next: DatasetItem[] = [
      {
        characters: '你好',
        meanings: ['hi'],
        readings: ['nihao'],
        level: 1,
        audio: null,
        key: 'hello',
      },
      { characters: '欢迎', meanings: ['welcome'], readings: [], level: 1, audio: null },
    ]

    const preview = await store.updateDeck('mandarin', { items: next, version: 2, dryRun: true })
    expect(preview.applied).toBe(false)
    expect(preview.summary).toMatchObject({
      added: 1,
      changed: 1,
      dropped: 1,
      droppedWithProgress: 1,
    })

    await store.updateDeck('mandarin', { items: next, version: 2 })
    const kept = (await store.getDatasets()).datasets.find(deck => deck.id === 'mandarin')
    expect(kept).toMatchObject({ total: 3, version: 2, new: 1, learning: 2 })

    await store.updateDeck('mandarin', { items: next, dropped: 'remove' })
    const removed = (await store.getDatasets()).datasets.find(deck => deck.id === 'mandarin')
    expect(removed).toMatchObject({ total: 2, learning: 1 })
    await expect(store.updateDeck('hangul', { items: next })).rejects.toThrow(
      /updated with the app/
    )
  })
})
