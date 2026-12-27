import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import type { DatasetConfig, DatasetItem } from '@shared/types'
import {
  DEFAULT_PARAMETERS,
  FSRS_VERSION,
  NEW_CARD,
  Rating,
  createScheduler,
} from '../../shared/fsrs7'
import { SrsService } from '../../shared/service/srs-service'
import { SqliteStorage } from '../src/storage/sqlite'

const DAY = 24 * 60 * 60 * 1000
const START = Date.UTC(2026, 11, 1)

function word(characters: string, overrides: Partial<DatasetItem> = {}): DatasetItem {
  return {
    type: 'vocabulary',
    characters,
    meanings: ['to go'],
    readings: ['ga'],
    level: 1,
    audio: null,
    ...overrides,
  }
}

function deck(overrides: Partial<DatasetConfig> = {}): DatasetConfig {
  return {
    id: 'words',
    name: 'Words',
    language: 'ko',
    file: 'words.json',
    mode: 'srs',
    srs: { reefAfter: '1d' },
    ...overrides,
  } as DatasetConfig
}

describe('reviewing with FSRS-7', () => {
  let now: number
  let storage: SqliteStorage
  let service: SrsService
  let ids: number[]

  async function open(config: DatasetConfig, items: DatasetItem[]): Promise<void> {
    storage = new SqliteStorage(':memory:')
    service = new SrsService(
      storage,
      { list: async () => [config], items: async () => items },
      () => now
    )
    await service.init()
    ids = (await storage.listItems('words')).map(item => item.id)
  }

  beforeEach(() => {
    now = START
  })

  afterEach(async () => {
    await service.close()
  })

  it('sends a word the person already knows to the reef, out of the queue', async () => {
    await open(deck(), [word('a'), word('b')])
    const [known, taught] = ids

    assert.equal(await service.learnItems([taught], 'words', [known]), 2)

    const due = await service.startReview('words')
    assert.deepEqual(
      due.map(card => card.id),
      [taught]
    )
    const reef = await service.reefWords('words')
    assert.deepEqual(
      reef.map(entry => entry.id),
      [known]
    )

    // Brought back, it is due like any reef word.
    await service.requeueWord(known)
    assert.equal((await service.startReview('words')).length, 2)
  })

  it('gives each word a memory for every question the deck asks, due at once', async () => {
    await open(deck(), [
      word('가'),
      word('나', { meanings: [] }),
      word('다', { meanings: [], readings: [] }),
    ])
    await service.learnItems(ids)

    const kinds = async (index: number) =>
      (await storage.getFacets(ids[index])).map(facet => facet.kind).sort()
    assert.deepEqual(await kinds(0), ['meaning', 'reading'])
    assert.deepEqual(await kinds(1), ['reading'])
    assert.deepEqual(await kinds(2), ['self-grade'])
    for (const facet of await storage.listFacets('words', 'learning')) {
      assert.equal(facet.due_at, START)
      assert.equal(facet.reviewed_at, null)
    }
    assert.equal((await storage.getItem(ids[0]))?.srs_state, 'learning')
  })

  it('only asks what the deck asks', async () => {
    await open(deck({ ask: ['reading'] }), [word('가')])
    await service.learnItems(ids)
    assert.deepEqual(
      (await storage.getFacets(ids[0])).map(facet => facet.kind),
      ['reading']
    )
  })

  it('does not learn a word twice', async () => {
    await open(deck(), [word('가')])
    assert.equal(await service.learnItems(ids), 1)
    assert.equal(await service.learnItems(ids), 0)
  })

  it('asks one memory per word and shows what each rating would schedule', async () => {
    await open(deck(), [word('가'), word('나')])
    await service.learnItems(ids)

    const due = await service.startReview('words')
    assert.equal(due.length, 2)
    assert.deepEqual(
      due.map(card => card.question_type),
      ['meaning', 'meaning']
    )
    const { next } = due[0]
    assert.ok(next[1] < next[2] && next[2] < next[3] && next[3] < next[4], JSON.stringify(next))
    assert.ok(next[1] >= 60_000)
  })

  it('spreads the siblings: after one memory is rated, the other is asked, not the same one', async () => {
    await open(deck(), [word('가')])
    await service.learnItems(ids)

    const [first] = await service.startReview('words')
    await service.rate(ids[0], { rating: Rating.GotIt, question_type: first.question_type })
    now += DAY

    const [second, ...rest] = await service.startReview('words')
    assert.equal(rest.length, 0)
    assert.notEqual(second.question_type, first.question_type)
  })

  it('schedules the rated memory and logs the review with its rating', async () => {
    await open(deck(), [word('가')])
    await service.learnItems(ids)

    const result = await service.rate(ids[0], {
      rating: Rating.GotIt,
      question_type: 'meaning',
      input: 'go',
    })
    assert.equal(result.srs_state, 'learning')
    assert.equal(result.reef, false)
    assert.equal(result.dueAt, START + result.intervalMs)
    assert.equal(result.grew, true)
    assert.deepEqual(Object.keys(result.next), ['1', '2', '3', '4'])

    const meaning = (await storage.getFacets(ids[0])).find(facet => facet.kind === 'meaning')
    assert.equal(meaning?.reps, 1)
    assert.equal(meaning?.due_at, result.dueAt)
    const [review] = await storage.listReviews(ids[0])
    assert.equal(review.rating, Rating.GotIt)
    assert.equal(review.correct, true)
    assert.equal(review.input, 'go')
    assert.equal(review.question_type, 'meaning')
    assert.equal(review.fsrs_version, FSRS_VERSION)
    assert.equal(review.elapsed_days, 0)
    assert.equal(review.interval_ms, result.intervalMs)
    assert.equal(review.retrievability, null)
    assert.equal(review.stability_long_before, null)
    assert.equal(review.difficulty_before, null)
    assert.equal(review.stability_long_after, meaning?.stability_long)
    assert.equal(review.stability_short_after, meaning?.stability_short)
    assert.equal(review.difficulty_after, meaning?.difficulty)
  })

  it('brings a missed memory back within the hour and counts the lapse', async () => {
    await open(deck(), [word('가')])
    await service.learnItems(ids)
    await service.rate(ids[0], { rating: Rating.GotIt, question_type: 'meaning' })
    now += 5 * DAY

    const result = await service.rate(ids[0], { rating: Rating.NotYet, question_type: 'meaning' })
    assert.ok(result.intervalMs < DAY, `interval was ${result.intervalMs}`)
    assert.equal(result.grew, false)
    const meaning = (await storage.getFacets(ids[0])).find(facet => facet.kind === 'meaning')
    assert.equal(meaning?.lapses, 1)
    assert.equal((await storage.listReviews(ids[0]))[1].correct, false)
  })

  it('makes a word a reef word only when every one of its memories is far enough ahead', async () => {
    await open(deck(), [word('가')])
    await service.learnItems(ids)

    const first = await service.rate(ids[0], { rating: Rating.Easy, question_type: 'meaning' })
    assert.equal(first.reef, false)
    assert.equal((await storage.getItem(ids[0]))?.srs_state, 'learning')

    const second = await service.rate(ids[0], { rating: Rating.Easy, question_type: 'reading' })
    assert.equal(second.reef, true)
    assert.equal((await storage.getItem(ids[0]))?.srs_state, 'reef')
    assert.deepEqual(await service.startReview('words'), [])
    assert.equal((await service.reefWords('words')).length, 1)
  })

  it('keeps a word out of the reef when a memory is not past the threshold', async () => {
    await open(deck({ srs: { reefAfter: '60d' } }), [word('가', { meanings: [] })])
    await service.learnItems(ids)
    const result = await service.rate(ids[0], { rating: Rating.GotIt, question_type: 'reading' })
    assert.equal(result.reef, false)
  })

  it('describes each memory of a reef word', async () => {
    await open(deck(), [word('가')])
    await service.learnItems(ids)
    await service.rate(ids[0], { rating: Rating.Easy, question_type: 'meaning' })
    await service.rate(ids[0], { rating: Rating.Easy, question_type: 'reading' })

    const [reef] = await service.reefWords('words')
    assert.equal(reef.characters, '가')
    assert.deepEqual(reef.memories.map(memory => memory.kind).sort(), ['meaning', 'reading'])
    for (const memory of reef.memories) {
      assert.equal(memory.reps, 1)
      assert.ok((memory.intervalMs ?? 0) >= DAY)
    }
  })

  it('brings a reef word back with every memory due and its memory kept', async () => {
    await open(deck(), [word('가')])
    await service.learnItems(ids)
    await service.rate(ids[0], { rating: Rating.Easy, question_type: 'meaning' })
    await service.rate(ids[0], { rating: Rating.Easy, question_type: 'reading' })
    const before = await storage.getFacets(ids[0])
    now += 3 * DAY

    await service.requeueWord(ids[0])

    assert.equal((await storage.getItem(ids[0]))?.srs_state, 'learning')
    const after = await storage.getFacets(ids[0])
    for (const facet of after) {
      assert.equal(facet.due_at, now)
      const old = before.find(entry => entry.kind === facet.kind)
      assert.equal(facet.stability_long, old?.stability_long)
      assert.equal(facet.reps, old?.reps)
    }
    assert.equal((await service.startReview('words')).length, 1)
    assert.equal((await service.reefWords('words')).length, 0)
  })

  it('only brings back reef words', async () => {
    await open(deck(), [word('가')])
    await assert.rejects(() => service.requeueWord(ids[0]), /reef word/)
    await assert.rejects(() => service.requeueWord(999), /not found/)
  })

  it('uses the learner’s retention over the deck’s', async () => {
    await open(deck({ srs: { desiredRetention: 0.9 } }), [word('가', { meanings: [] })])
    await service.learnItems(ids)
    const [relaxed] = await service.startReview('words', { retention: 0.8 })
    const [thorough] = await service.startReview('words', { retention: 0.95 })
    assert.ok(relaxed.next[3] > thorough.next[3])

    const rated = await service.rate(ids[0], {
      rating: Rating.GotIt,
      question_type: 'reading',
      retention: 0.95,
    })
    assert.equal(rated.intervalMs, thorough.next[3])
  })

  it('lets a deck override the FSRS-7 weights', async () => {
    const custom = [...DEFAULT_PARAMETERS]
    custom[0] = 0.5
    const expected = createScheduler({ desiredRetention: 0.9, parameters: custom }).preview(
      NEW_CARD,
      START
    )[Rating.NotYet].intervalMs
    const defaultExpected = createScheduler({ desiredRetention: 0.9 }).preview(NEW_CARD, START)[
      Rating.NotYet
    ].intervalMs
    assert.notEqual(expected, defaultExpected)

    await open(deck({ srs: { desiredRetention: 0.9, parameters: custom } }), [
      word('가', { meanings: [] }),
    ])
    await service.learnItems(ids)

    const [card] = await service.startReview('words')
    assert.equal(card.next[Rating.NotYet], expected)
    const rated = await service.rate(ids[0], {
      rating: Rating.NotYet,
      question_type: 'reading',
    })
    assert.equal(rated.intervalMs, expected)
  })

  it('refuses to rate a word that is not being learned or a memory it does not have', async () => {
    await open(deck(), [word('가', { meanings: [] })])
    await assert.rejects(
      () => service.rate(ids[0], { rating: Rating.GotIt, question_type: 'reading' }),
      /being learned/
    )
    await service.learnItems(ids)
    await assert.rejects(
      () => service.rate(ids[0], { rating: Rating.GotIt, question_type: 'meaning' }),
      /no meaning memory/
    )
  })

  it('limits a review to the oldest due memories', async () => {
    await open(deck(), [word('가'), word('나'), word('다')])
    await service.learnItems([ids[2]])
    now += 1000
    await service.learnItems([ids[0], ids[1]])
    now += 1000

    const due = await service.startReview('words', { limit: 2 })
    assert.equal(due.length, 2)
    assert.equal((await service.startReview('words')).length, 3)
    assert.equal(due[0].id, ids[2])
  })
})
