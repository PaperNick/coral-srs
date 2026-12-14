import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import type { DatasetConfig, DatasetItem } from '@shared/types'
import type { DatasetSource } from '../../shared/datasets'
import { ConflictError, NotFoundError } from '../../shared/domain'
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

  it('gives a smart-review deck its review steps', async () => {
    await service.installDeck(REQUEST)
    const steps = await service.srsConfigFor('mandarin')

    assert.ok(steps.stages.length > 1)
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

  it('removes the deck with its cards, reviews and steps', async () => {
    const [item] = await service.practiceItems('mandarin')
    await service.learnItems([item.id])
    await service.recordReview(item, 'meaning', 'hello', true)
    assert.equal((await storage.listReviews()).length, 1)

    await service.removeDeck('mandarin')

    assert.equal(
      (await service.stats()).datasets.some(d => d.id === 'mandarin'),
      false
    )
    assert.equal(await storage.countItems('mandarin'), 0)
    assert.equal((await storage.listReviews()).length, 0)
    assert.equal(await storage.getSrsConfig('mandarin'), null)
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
