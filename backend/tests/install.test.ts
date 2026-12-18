import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import type { DatasetConfig, DatasetItem } from '@shared/types'
import type { DatasetSource } from '../../shared/datasets'
import { ConflictError, NotFoundError } from '../../shared/domain'
import { DEFAULT_PARAMETERS } from '../../shared/fsrs7'
import { SrsService } from '../../shared/service/srs-service'
import { SqliteStorage } from '../src/storage/sqlite'

const BUILT_IN: DatasetConfig = {
  id: 'hangul',
  name: 'Hangul',
  language: 'ko',
  file: 'hangul.json',
  mode: 'practice',
  unit: 'characters',
}

/** A built-in registry with one deck, and a count of how often its items were read. */
class FakeSource implements DatasetSource {
  reads: string[] = []
  async list(): Promise<unknown[]> {
    return [BUILT_IN]
  }
  async items(dataset: DatasetConfig): Promise<DatasetItem[]> {
    this.reads.push(dataset.id)
    return [{ characters: 'ㄱ', readings: ['g'], level: 1, audio: null }]
  }
}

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
  {
    characters: '谢谢',
    meanings: ['thanks'],
    readings: ['xiexie'],
    level: 1,
    audio: null,
    key: 'thanks',
  },
]
const REQUEST = { entry: ENTRY, items: ITEMS, origin: 'https://example.org/mandarin.json' }

describe('installing a deck', () => {
  let storage: SqliteStorage
  let source: FakeSource
  let service: SrsService

  beforeEach(async () => {
    storage = new SqliteStorage(':memory:')
    source = new FakeSource()
    service = new SrsService(storage, source)
    await service.init()
  })

  it('adds the deck, its cards and where it came from', async () => {
    const dataset = await service.installDeck({ ...REQUEST, declaredId: 'zh-mandarin' })

    assert.equal(dataset.id, 'mandarin')
    assert.equal(dataset.source, 'custom')
    assert.equal(dataset.origin, 'https://example.org/mandarin.json')

    const { datasets } = await service.stats()
    const deck = datasets.find(d => d.id === 'mandarin')
    assert.equal(deck?.total, 2)
    assert.equal(deck?.new, 2)
    assert.equal(deck?.unit, 'words')
    assert.equal(datasets.find(d => d.id === 'hangul')?.source, 'builtin')

    const [first] = await service.practiceItems('mandarin')
    assert.equal(first.key, 'hello')
    const [stored] = await storage.listInstalledDecks()
    assert.equal(stored.declaredId, 'zh-mandarin')
    assert.equal(stored.source, 'custom')
  })

  it('gives a smart-review deck its memory settings', async () => {
    await service.installDeck(REQUEST)
    const settings = await service.settingsFor('mandarin')

    assert.equal(settings.desiredRetention, 0.9)
    assert.equal(settings.reefAfter, 60 * 24 * 60 * 60 * 1000)
    assert.deepEqual(settings.parameters, DEFAULT_PARAMETERS)
  })

  it('lets an added deck override the FSRS-7 weights', async () => {
    const custom = [...DEFAULT_PARAMETERS]
    custom[0] = 0.25
    await service.installDeck({
      ...REQUEST,
      entry: { ...ENTRY, srs: { parameters: custom, desiredRetention: 0.95 } },
    })
    const settings = await service.settingsFor('mandarin')

    assert.equal(settings.desiredRetention, 0.95)
    assert.deepEqual(settings.parameters, custom)
  })

  it('keeps the deck after a restart, without reading its cards from the source again', async () => {
    await service.installDeck(REQUEST)
    source.reads = []

    const restarted = new SrsService(storage, source)
    await restarted.init()

    assert.ok((await restarted.stats()).datasets.some(d => d.id === 'mandarin'))
    assert.deepEqual(source.reads, [])
  })

  it('refuses an id that is already in use, built in or added', async () => {
    await assert.rejects(
      service.installDeck({ ...REQUEST, entry: { ...ENTRY, id: 'hangul' } }),
      ConflictError
    )
    await service.installDeck(REQUEST)
    await assert.rejects(
      service.installDeck({ ...REQUEST, origin: 'https://example.org/other.json' }),
      ConflictError
    )
  })

  it('refuses the same link twice, however it is written', async () => {
    await service.installDeck(REQUEST)

    await assert.rejects(
      service.installDeck({
        ...REQUEST,
        entry: { ...ENTRY, id: 'mandarin-2' },
        origin: 'HTTPS://example.org/mandarin.json#top',
      }),
      /already added/
    )
  })

  it('adds nothing when the cards or the link are bad', async () => {
    await assert.rejects(service.installDeck({ ...REQUEST, items: [] }), /no cards/)
    await assert.rejects(
      service.installDeck({ ...REQUEST, items: [{ readings: [] } as unknown as DatasetItem] }),
      /no "characters"/
    )
    await assert.rejects(service.installDeck({ ...REQUEST, origin: 'file:///x' }), /http/)
    await assert.rejects(
      service.installDeck({ ...REQUEST, origin: 42 as unknown as string }),
      /http/
    )
    await assert.rejects(
      service.installDeck({ ...REQUEST, items: 'not a list' as unknown as DatasetItem[] }),
      /must be a list/
    )
    await assert.rejects(
      service.installDeck({ ...REQUEST, source: 'builtin' as never }),
      /source must be/
    )
    await assert.rejects(
      service.installDeck({ ...REQUEST, entry: { ...ENTRY, id: 'Bad Id' } }),
      /lowercase letters/
    )

    assert.deepEqual(await storage.listInstalledDecks(), [])
    assert.equal((await service.stats()).datasets.length, 1)
  })

  it('records a catalog deck as community', async () => {
    const dataset = await service.installDeck({ ...REQUEST, source: 'community' })

    assert.equal(dataset.source, 'community')
  })
})

describe('removing a deck', () => {
  let storage: SqliteStorage
  let service: SrsService

  beforeEach(async () => {
    storage = new SqliteStorage(':memory:')
    service = new SrsService(storage, new FakeSource())
    await service.init()
    await service.installDeck(REQUEST)
  })

  it('removes the deck with its cards, memories and reviews', async () => {
    const [item] = await service.practiceItems('mandarin')
    await service.learnItems([item.id])
    const [memory] = await storage.getFacets(item.id)
    await service.rate(item.id, { rating: 3, question_type: memory.kind, input: 'hello' })
    assert.equal((await storage.listReviews()).length, 1)
    assert.ok((await storage.getFacets(item.id)).length > 0)

    await service.removeDeck('mandarin')

    assert.equal(
      (await service.stats()).datasets.some(d => d.id === 'mandarin'),
      false
    )
    assert.equal(await storage.countItems('mandarin'), 0)
    assert.equal((await storage.listReviews()).length, 0)
    assert.deepEqual(await storage.getFacets(item.id), [])
    assert.deepEqual(await storage.listInstalledDecks(), [])
  })

  it('lets the same link and id be added again afterwards', async () => {
    await service.removeDeck('mandarin')

    await service.installDeck(REQUEST)

    assert.equal((await service.practiceItems('mandarin')).length, 2)
  })

  it('leaves the other decks alone', async () => {
    await service.removeDeck('mandarin')

    assert.equal((await service.stats()).datasets.find(d => d.id === 'hangul')?.total, 1)
  })

  it('never removes a built-in deck', async () => {
    await assert.rejects(service.removeDeck('hangul'), /Built-in decks/)
    assert.equal((await service.stats()).datasets.length, 2)
  })

  it('says so when the deck is not there', async () => {
    await assert.rejects(service.removeDeck('nope'), NotFoundError)
  })
})

describe('an added deck whose id a built-in deck now uses', () => {
  it('is skipped with a warning, and its cards stay stored', async () => {
    const storage = new SqliteStorage(':memory:')
    await storage.init()
    await storage.installDeck(
      {
        id: 'hangul',
        entry: { ...ENTRY, id: 'hangul' },
        origin: 'https://example.org/clash.json',
        declaredId: null,
        source: 'custom',
        installedAt: 1,
      },
      []
    )

    const service = new SrsService(storage, new FakeSource())
    await service.init()
    const { datasets, warnings } = await service.stats()

    assert.equal(datasets.length, 1)
    assert.equal(datasets[0].source, 'builtin')
    assert.match((warnings ?? []).join(' '), /built-in deck already uses that id/)
  })
})

describe('updating an added deck', () => {
  let storage: SqliteStorage
  let service: SrsService
  const card = (key: string, characters: string, meanings: string[]): DatasetItem => ({
    key,
    characters,
    meanings,
    readings: [],
    level: 1,
    audio: null,
  })
  const V1 = [card('a', 'A', ['one']), card('b', 'B', ['two']), card('c', 'C', ['three'])]
  const entry = { ...ENTRY, version: 1, ask: ['meaning' as const] }

  /** Card `b` is mastered and has a review; card `c` is only started. */
  async function setUp(): Promise<void> {
    await service.installDeck({ entry, items: V1, origin: 'https://example.org/u.json' })
    const [, b, c] = await storage.listItems('mandarin')
    await storage.updateItem(b.id, { srs_state: 'reef' })
    await storage.updateItem(c.id, { srs_state: 'learning' })
    await storage.insertReview({
      item_id: c.id,
      dataset: 'mandarin',
      question_type: 'meaning',
      input: 'x',
      correct: true,
      rating: 3,
      srs_state_after: 'learning',
      answered_at: 1,
    })
  }

  beforeEach(async () => {
    storage = new SqliteStorage(':memory:')
    service = new SrsService(storage, new FakeSource())
    await service.init()
    await setUp()
  })

  const V2 = [card('b', 'B', ['two']), card('c', 'C', ['3']), card('d', 'D', ['four'])]

  it('previews the delta without changing anything', async () => {
    const { summary, applied } = await service.updateDeck('mandarin', {
      items: V2,
      version: 2,
      dryRun: true,
    })

    assert.equal(applied, false)
    assert.deepEqual(
      [summary.added, summary.changed, summary.dropped, summary.unchanged],
      [1, 1, 1, 1]
    )
    assert.deepEqual([summary.fromVersion, summary.toVersion, summary.available], [1, 2, true])
    assert.equal(summary.droppedWithProgress, 0)
    const cards = summary.cards!
    assert.deepEqual(
      cards.added.map(card => card.characters),
      ['D']
    )
    assert.deepEqual(
      cards.changed.map(card => [card.characters, card.changes]),
      [['C', [{ field: 'meanings', before: ['three'], after: ['3'] }]]]
    )
    assert.deepEqual(
      cards.dropped.map(card => [card.characters, card.progress]),
      [['A', 'new']]
    )
    assert.equal((await storage.listItems('mandarin')).length, 3)
  })

  it('only lists the cards when previewing', async () => {
    const applied = await service.updateDeck('mandarin', { items: V2, version: 2 })

    assert.equal(applied.summary.cards, undefined)
  })

  it('adds and changes cards, keeps progress, and keeps dropped cards by default', async () => {
    const { applied, dataset } = await service.updateDeck('mandarin', { items: V2, version: 2 })

    assert.equal(applied, true)
    assert.equal(dataset.version, 2)
    const items = await storage.listItems('mandarin')
    assert.deepEqual(
      items.map(item => [item.key, item.srs_state, item.meanings[0]]),
      [
        ['a', 'new', 'one'],
        ['b', 'reef', 'two'],
        ['c', 'learning', '3'],
        ['d', 'new', 'four'],
      ]
    )
    assert.equal((await storage.listReviews()).length, 1)
    assert.equal((await service.stats()).datasets.find(d => d.id === 'mandarin')?.total, 4)
  })

  it('removes the dropped cards, and their reviews, only when asked', async () => {
    const [a] = await storage.listItems('mandarin')
    await storage.insertReview({
      item_id: a.id,
      dataset: 'mandarin',
      question_type: 'meaning',
      input: 'x',
      correct: false,
      rating: 1,
      srs_state_after: 'new',
      answered_at: 2,
    })

    const { summary } = await service.updateDeck('mandarin', {
      items: V2,
      version: 2,
      dropped: 'remove',
    })

    assert.equal(summary.dropped, 1)
    assert.deepEqual(
      (await storage.listItems('mandarin')).map(item => item.key),
      ['b', 'c', 'd']
    )
    assert.equal((await storage.listReviews()).length, 1)
  })

  it('reports an up to date deck, and does nothing', async () => {
    const { summary, applied } = await service.updateDeck('mandarin', { items: V1 })

    assert.equal(summary.available, false)
    assert.equal(applied, false)
  })

  it('never moves a deck to a lower version, even when the cards change', async () => {
    await service.updateDeck('mandarin', { items: V1, version: 3 })
    const { dataset, summary, applied } = await service.updateDeck('mandarin', {
      items: V2,
      version: 2,
    })

    assert.equal(dataset.version, 3)
    assert.equal(summary.toVersion, 3)
    assert.equal(summary.changed, 1)
    assert.equal(applied, true)
  })

  it('leaves dropped-only files alone unless asked to remove the cards', async () => {
    const droppedOnly = [card('a', 'A', ['one']), card('b', 'B', ['two'])]
    const preview = await service.updateDeck('mandarin', { items: droppedOnly, dryRun: true })

    assert.equal(preview.summary.dropped, 1)
    assert.equal(preview.summary.available, false)
    assert.equal((await service.updateDeck('mandarin', { items: droppedOnly })).applied, false)

    const removed = await service.updateDeck('mandarin', {
      items: droppedOnly,
      dropped: 'remove',
    })
    assert.equal(removed.summary.available, true)
    assert.equal(removed.applied, true)
    assert.equal((await storage.listItems('mandarin')).length, 2)
  })

  it('applies a version bump on its own, and keeps the choices made for the deck', async () => {
    const { dataset, applied } = await service.updateDeck('mandarin', {
      items: V1,
      version: 3,
      description: 'Newer',
      glyph: '你',
    })

    assert.equal(applied, true)
    assert.equal(dataset.version, 3)
    assert.equal(dataset.description, 'Newer')
    assert.deepEqual(dataset.display, { glyph: '你' })
    assert.deepEqual(
      [dataset.name, dataset.mode, dataset.ask],
      ['Mandarin Starter', 'srs', ['meaning']]
    )
  })

  it('refuses a version that cannot answer what the deck asks, and changes nothing', async () => {
    const noMeaning: DatasetItem[] = [{ ...card('b', 'B', []), readings: ['bee'] }]

    await assert.rejects(service.updateDeck('mandarin', { items: noMeaning }), /needs a meaning/)
    await assert.rejects(service.updateDeck('mandarin', { items: [] }), /no cards/)
    await assert.rejects(
      service.updateDeck('mandarin', { items: V2, dropped: 'maybe' as never }),
      /keep' or 'remove/
    )
    assert.equal((await storage.listItems('mandarin')).length, 3)
  })

  it('only updates decks that were added', async () => {
    await assert.rejects(service.updateDeck('hangul', { items: V2 }), /updated with the app/)
    await assert.rejects(service.updateDeck('nope', { items: V2 }), NotFoundError)
  })
})
