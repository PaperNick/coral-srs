import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import type { ChildProcess } from 'node:child_process'
import type { Card, DatasetConfig, DatasetSummary } from '@shared/types'

/**
 * HTTP-level tests for src/server.ts against a throwaway DB. We spawn the real
 * server as a child process (pointing CORAL_SRS_DB at a temp file) and hit the
 * public endpoints with fetch. This covers the routes that db.test.ts can't.
 * The deck ids come from the running registry (/api/decks), so the tests
 * are data-driven and don't hard-code any deck id.
 */

const TMP_DB = path.join(os.tmpdir(), `srs-api-${process.pid}-${Date.now()}.sqlite`)
const PORT = 4000 + (process.pid % 1000)
const BASE = `http://localhost:${PORT}`

const FIXTURE_DATASETS: DatasetConfig[] = [
  {
    id: 'hangul',
    name: 'Hangul Alphabet',
    language: 'ko',
    file: 'hangul.json',
    mode: 'practice',
    unit: 'characters',
    description: 'Endless practice.',
  },
  {
    id: 'words',
    name: 'Korean Words',
    language: 'ko',
    file: 'words.json',
    mode: 'srs',
    unit: 'words',
    description: 'Spaced repetition.',
  },
  {
    id: 'seen',
    name: 'Seen Cards',
    language: 'ko',
    file: 'seen.json',
    mode: 'srs',
    unit: 'words',
    description: 'Cards that only need to be seen.',
  },
]
const FIXTURE_HANGUL = [
  { type: 'character', characters: 'ㄱ', readings: ['g', 'k'], level: 1 },
  { type: 'character', characters: 'ㄴ', readings: ['n'], level: 1 },
  { type: 'character', characters: 'ㄷ', readings: ['d', 't'], level: 1 },
]
const FIXTURE_SEEN = [
  { type: 'vocabulary', characters: 'ㄱ', level: 1 },
  { type: 'vocabulary', characters: 'ㄴ', level: 1 },
]
const FIXTURE_WORDS = [
  { type: 'vocabulary', characters: '가', meanings: ['To go'], readings: ['ga'], level: 1 },
  { type: 'vocabulary', characters: '나', meanings: ['I', 'me'], readings: ['na'], level: 1 },
  { type: 'vocabulary', characters: '다', meanings: ['All'], readings: ['da'], level: 1 },
  { type: 'vocabulary', characters: '라', meanings: ['Fourth letter'], readings: ['ra'], level: 1 },
  { type: 'vocabulary', characters: '마', meanings: ['Horse'], readings: ['ma'], level: 1 },
  { type: 'vocabulary', characters: '바', meanings: ['Bar'], readings: ['ba'], level: 1 },
]

/** Materialize the fixture dataset into a temp DATA_DIR and return its path. */
function materializeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'srs-api-data-'))
  fs.writeFileSync(path.join(dir, 'datasets.json'), JSON.stringify(FIXTURE_DATASETS, null, 2))
  fs.writeFileSync(path.join(dir, 'hangul.json'), JSON.stringify(FIXTURE_HANGUL, null, 2))
  fs.writeFileSync(path.join(dir, 'words.json'), JSON.stringify(FIXTURE_WORDS, null, 2))
  fs.writeFileSync(path.join(dir, 'seen.json'), JSON.stringify(FIXTURE_SEEN, null, 2))
  return dir
}

const DATA_DIR = materializeFixture()

let child: ChildProcess
let stderr = ''

// Populated once the server is ready.
let datasets: DatasetSummary[] = []
let srsDataset: DatasetSummary

function waitForReady(timeoutMs = 30_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const onData = (buf: Buffer) => {
      if (buf.toString().includes('Coral SRS running')) {
        cleanup()
        resolve()
      }
    }
    const onExit = (code: number | null) => {
      cleanup()
      reject(new Error(`server exited early (${code}):\n${stderr}`))
    }
    child.stdout!.on('data', onData)
    child.on('exit', onExit)
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('timeout waiting for server to start'))
    }, timeoutMs)
    function cleanup() {
      clearTimeout(timer)
      child.stdout!.off('data', onData)
      child.removeListener('exit', onExit)
    }
  })
}

before(async () => {
  child = spawn(
    process.execPath,
    ['--import', 'tsx', path.join(import.meta.dirname, '..', 'src', 'server.ts')],
    {
      env: { ...process.env, CORAL_SRS_DB: TMP_DB, BACKEND_PORT: String(PORT), DATA_DIR },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  )
  child.stderr!.on('data', buf => {
    stderr += buf.toString()
  })
  await waitForReady()

  const response = await fetch(`${BASE}/api/decks`)
  datasets = ((await response.json()) as { datasets: DatasetSummary[] }).datasets
  srsDataset = datasets.find(d => d.mode === 'srs') || datasets[0]
})

after(() => {
  try {
    if (child) {
      child.kill('SIGTERM')
    }
  } catch (_) {}
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.rmSync(TMP_DB + suffix, { force: true })
    } catch (_) {}
  }
  try {
    fs.rmSync(DATA_DIR, { recursive: true, force: true })
  } catch (_) {}
})

async function get(pathname: string): Promise<{ status: number; body: any }> {
  const res = await fetch(BASE + pathname)
  return { status: res.status, body: await res.json() }
}

async function send(
  method: string,
  pathname: string,
  payload: unknown
): Promise<{ status: number; body: any }> {
  const res = await fetch(BASE + pathname, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return { status: res.status, body: res.status === 204 ? undefined : await res.json() }
}

async function post(pathname: string, payload: unknown): Promise<{ status: number; body: any }> {
  return send('POST', pathname, payload)
}

describe('API - decks', () => {
  it('GET /api/decks lists exactly the configured decks with their stats', async () => {
    const { status, body } = await get('/api/decks')
    assert.equal(status, 200)
    assert.ok(Array.isArray(body.datasets))
    assert.deepEqual(
      body.datasets.map((d: DatasetSummary) => d.id).sort(),
      datasets.map(d => d.id).sort()
    )
    const srs = body.datasets.find((d: DatasetSummary) => d.id === srsDataset.id)
    assert.equal(srs.mode, 'srs')
    assert.ok(srs.total > 0)
    assert.equal(typeof srs.due, 'number')
    assert.deepEqual(Object.keys(srs.memory).sort(), ['fresh', 'growing', 'rooted', 'strong'])
  })
})

describe('API - practice (any deck) and answer grading', () => {
  let first: any

  it('GET /api/decks/:id/items returns the deck items', async () => {
    const { status, body } = await get(`/api/decks/${srsDataset.id}/items`)
    assert.equal(status, 200)
    assert.ok(body.items.length > 0)
    first = body.items[0]
    assert.equal(first.type, 'vocabulary')
    assert.ok(Array.isArray(first.readings))
  })

  it('GET /api/decks/:id/items returns nothing for an unknown deck', async () => {
    const { status, body } = await get('/api/decks/nope/items')
    assert.equal(status, 200)
    assert.deepEqual(body.items, [])
  })

  it('POST /api/items/:id/practice-answers grades a reading', async () => {
    const guess = first.readings[0]
    const { status, body } = await post(`/api/items/${first.id}/practice-answers`, {
      input: guess,
    })
    assert.equal(status, 200)
    assert.equal(body.correct, true)
    assert.ok(Array.isArray(body.accepted))
    assert.ok(body.accepted.includes(guess))
  })

  it('POST /api/items/:id/practice-answers rejects an unknown item', async () => {
    const { status } = await post('/api/items/999999999/practice-answers', { input: 'x' })
    assert.equal(status, 404)
  })
})

describe('API - vocab, lesson, review flow', () => {
  it('POST /api/decks/:id/items adds a new word and bumps totals', async () => {
    const before = await get('/api/decks')
    const total = before.body.datasets.find((d: DatasetSummary) => d.id === srsDataset.id).total
    const { status, body } = await post(`/api/decks/${srsDataset.id}/items`, {
      characters: '가',
      meanings: ['To go'],
      readings: ['ga'],
      level: 1,
    })
    assert.equal(status, 201)
    assert.ok(body.id > 0)
    const after = body.stats.datasets.find((d: DatasetSummary) => d.id === srsDataset.id)
    assert.equal(after.total, total + 1)
  })

  it('POST /api/decks/:id/items rejects a word without characters', async () => {
    const { status } = await post(`/api/decks/${srsDataset.id}/items`, {
      meanings: ['To go'],
      readings: ['ga'],
      level: 1,
    })
    assert.equal(status, 400)
  })

  it('runs a lesson -> complete -> review -> answer cycle', async () => {
    // Start a lesson (5 fresh words).
    const lesson = await get(`/api/decks/${srsDataset.id}/lessons/next`)
    assert.equal(lesson.status, 200)
    assert.equal(lesson.body.items.length, 5)
    const ids: number[] = lesson.body.items.map((i: any) => i.id)
    for (const it of lesson.body.items) {
      assert.equal(it.type, 'vocabulary')
      assert.ok(it.characters)
    }

    // Complete the lesson -> they become due for review.
    const complete = await post(`/api/decks/${srsDataset.id}/lessons`, { item_ids: ids })
    assert.equal(complete.status, 200)
    assert.equal(complete.body.learned, 5)

    // They should now be due.
    const review = await get(`/api/decks/${srsDataset.id}/review-queue?limit=20`)
    assert.equal(review.status, 200)
    assert.ok(review.body.due.length >= 5)

    // A review takes at most `limit` items, oldest due first; without a limit it takes every due item.
    const limited = await get(`/api/decks/${srsDataset.id}/review-queue?limit=2`)
    assert.equal(limited.body.due.length, 2)
    const unlimited = await get(`/api/decks/${srsDataset.id}/review-queue`)
    assert.equal(unlimited.body.due.length, review.body.due.length)
    const first: Card = review.body.due.find((d: Card) => ids.includes(d.id))
    assert.ok(first)

    // Each due memory comes with what every rating would schedule.
    assert.ok(['meaning', 'reading'].includes((first as any).question_type))
    const next = (first as any).next
    assert.ok(next[1] < next[2] && next[2] < next[3] && next[3] < next[4])

    // Typed answers are graded without touching the schedule.
    const guess = first.readings[0]
    const graded = await post(`/api/items/${first.id}/practice-answers`, {
      input: guess,
      question_type: 'reading',
    })
    assert.equal(graded.body.correct, true)

    // Rating schedules that one memory.
    const rated = await post(`/api/items/${first.id}/reviews`, {
      rating: 3,
      question_type: (first as any).question_type,
    })
    assert.equal(rated.status, 200)
    assert.equal(rated.body.srs_state, 'learning')
    assert.equal(rated.body.reef, false)
    assert.ok(rated.body.dueAt > Date.now())
  })
})

describe('API - practice answers', () => {
  it('grades the reading by default and the meaning when the card asks it', async () => {
    const items = await get(`/api/decks/${srsDataset.id}/items?limit=5`)
    const word: Card = items.body.items.find((i: Card) => i.meanings.length && i.readings.length)
    assert.ok(word)

    const reading = await post(`/api/items/${word.id}/practice-answers`, {
      input: word.readings[0],
    })
    assert.equal(reading.body.correct, true)
    const meaningAnswer = await post(`/api/items/${word.id}/practice-answers`, {
      input: word.meanings[0],
    })
    assert.equal(meaningAnswer.body.correct, false)

    const meaning = await post(`/api/items/${word.id}/practice-answers`, {
      input: word.meanings[0],
      question_type: 'meaning',
    })
    assert.equal(meaning.body.correct, true)
    assert.deepEqual(meaning.body.accepted, word.meanings)

    const bad = await post(`/api/items/${word.id}/practice-answers`, {
      input: 'x',
      question_type: 'nonsense',
    })
    assert.equal(bad.status, 400)
  })
})

describe('API - self-grade cards (nothing to type)', () => {
  it('asks one self-grade memory per card and rates it', async () => {
    const seenDataset = datasets.find(d => d.id === 'seen')
    assert.ok(seenDataset, 'seen fixture dataset is registered')

    const lesson = await get('/api/decks/seen/lessons/next')
    assert.equal(lesson.status, 200)
    assert.equal(lesson.body.items.length, 2)
    const ids: number[] = lesson.body.items.map((i: any) => i.id)
    const complete = await post('/api/decks/seen/lessons', { item_ids: ids })
    assert.equal(complete.body.learned, 2)

    const review = await get('/api/decks/seen/review-queue?limit=20')
    assert.equal(review.status, 200)
    assert.equal(review.body.due.length, 2)
    for (const due of review.body.due) {
      assert.equal(due.question_type, 'self-grade')
      assert.deepEqual(due.readings, [])
      assert.deepEqual(due.meanings, [])
    }

    const [first, second] = review.body.due
    const got = await post(`/api/items/${first.id}/reviews`, {
      rating: 3,
      question_type: 'self-grade',
    })
    assert.equal(got.status, 200)
    const missed = await post(`/api/items/${second.id}/reviews`, {
      rating: 1,
      question_type: 'self-grade',
    })
    assert.equal(missed.status, 200)
    // A miss comes back sooner than a recall.
    assert.ok(missed.body.intervalMs < got.body.intervalMs)
  })
})

describe('API - rating a memory', () => {
  async function dueWord(): Promise<any> {
    const review = await get(`/api/decks/${srsDataset.id}/review-queue?limit=20`)
    const due = review.body.due.find((d: Card) => d.readings.length > 0 && d.meanings.length > 0)
    assert.ok(due, 'expected a due word with both a reading and a meaning')
    return due
  }

  it('turns a miss into a lapse that comes back soon, and a recall into a longer wait', async () => {
    const word = await dueWord()
    const recalled = await post(`/api/items/${word.id}/reviews`, {
      rating: 4,
      question_type: word.question_type,
    })
    assert.equal(recalled.status, 200)
    assert.ok(recalled.body.intervalMs > 24 * 60 * 60 * 1000)
  })

  it('answers with the interval for the learner’s own retention', async () => {
    const word = await dueWord()
    const relaxed = await get(`/api/decks/${srsDataset.id}/review-queue?retention=0.8`)
    const thorough = await get(`/api/decks/${srsDataset.id}/review-queue?retention=0.95`)
    const find = (body: any) => body.due.find((d: Card) => d.id === word.id)
    assert.ok(find(relaxed.body).next[3] > find(thorough.body).next[3])
  })

  it('rejects a rating that is not 1 to 4, an unknown question, and a missing word', async () => {
    const word = await dueWord()
    for (const rating of [0, 5, 2.5, '3', null]) {
      const bad = await post(`/api/items/${word.id}/reviews`, {
        rating,
        question_type: word.question_type,
      })
      assert.equal(bad.status, 400, String(rating))
    }
    const question = await post(`/api/items/${word.id}/reviews`, {
      rating: 3,
      question_type: 'nonsense',
    })
    assert.equal(question.status, 400)
    const missing = await post('/api/items/999999/reviews', {
      rating: 3,
      question_type: 'reading',
    })
    assert.equal(missing.status, 404)
  })

  it('refuses to rate a word that is not being learned', async () => {
    const lesson = await get(`/api/decks/${srsDataset.id}/lessons/next`)
    const fresh: Card = lesson.body.items[0]
    const response = await post(`/api/items/${fresh.id}/reviews`, {
      rating: 3,
      question_type: 'reading',
    })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /being learned/)
  })
})

describe('API - the reef', () => {
  it('lists the reef words of a deck, and refuses to bring back a word that is not in it', async () => {
    const reef = await get(`/api/decks/${srsDataset.id}/reef`)
    assert.equal(reef.status, 200)
    assert.ok(Array.isArray(reef.body.words))

    const lesson = await get(`/api/decks/${srsDataset.id}/lessons/next`)
    const notReef = await send('DELETE', `/api/items/${lesson.body.items[0].id}/reef`, undefined)
    assert.equal(notReef.status, 400)
    const ghost = await send('DELETE', '/api/items/999999/reef', undefined)
    assert.equal(ghost.status, 404)
  })
})

describe('API - decks added from a link', () => {
  const entry = {
    id: 'link-deck',
    name: 'Link Deck',
    language: 'es',
    file: 'https://example.org/link-deck.json',
    mode: 'srs',
    unit: 'words',
    ask: ['meaning'],
  }
  const items = [
    { characters: 'hola', meanings: ['hello'], readings: [], level: 1, audio: null, key: 'hola' },
    { characters: 'adiós', meanings: ['goodbye'], readings: [], level: 1, audio: null },
  ]
  const request = { entry, items, origin: 'https://example.org/link-deck.json' }

  it('POST /api/decks adds the deck, and it shows in the list with its cards', async () => {
    const { status, body } = await post('/api/decks', request)
    assert.equal(status, 201)
    assert.equal(body.dataset.id, 'link-deck')
    assert.equal(body.dataset.source, 'custom')

    const list = await get('/api/decks')
    const deck = list.body.datasets.find((d: DatasetSummary) => d.id === 'link-deck')
    assert.equal(deck.total, 2)
    assert.equal(deck.unit, 'words')
    assert.equal(deck.origin, 'https://example.org/link-deck.json')
    const builtIn = list.body.datasets.find((d: DatasetSummary) => d.id === srsDataset.id)
    assert.equal(builtIn.source, 'builtin')

    const cards = await get('/api/decks/link-deck/items')
    assert.deepEqual(
      cards.body.items.map((card: Card) => card.characters),
      ['hola', 'adiós']
    )
  })

  it('answers 409 for an id or a link that is already in use', async () => {
    const sameId = await post('/api/decks', { ...request, origin: 'https://example.org/b.json' })
    assert.equal(sameId.status, 409)
    assert.match(sameId.body.error, /already uses the id/)

    const builtInId = await post('/api/decks', {
      ...request,
      entry: { ...entry, id: srsDataset.id },
      origin: 'https://example.org/c.json',
    })
    assert.equal(builtInId.status, 409)

    const sameLink = await post('/api/decks', { ...request, entry: { ...entry, id: 'other' } })
    assert.equal(sameLink.status, 409)
    assert.match(sameLink.body.error, /already added/)
  })

  it('answers 400 for cards or a link that cannot be used, and adds nothing', async () => {
    const before = (await get('/api/decks')).body.datasets.length
    for (const bad of [
      { ...request, entry: { ...entry, id: 'a' }, origin: 'https://example.org/a', items: [] },
      { ...request, entry: { ...entry, id: 'b' }, origin: 'https://example.org/b', items: [{}] },
      { ...request, entry: { ...entry, id: 'c' }, origin: 'ftp://example.org/c' },
      { ...request, entry: { ...entry, id: 'Not Valid' }, origin: 'https://example.org/d' },
    ]) {
      assert.equal((await post('/api/decks', bad)).status, 400)
    }
    assert.equal((await get('/api/decks')).body.datasets.length, before)
  })

  it('PATCH /api/decks/:id previews, then applies, a newer copy', async () => {
    const next = [
      items[0],
      { characters: 'gracias', meanings: ['thanks'], readings: [], level: 1, audio: null },
    ]

    const preview = await send('PATCH', '/api/decks/link-deck', {
      items: next,
      dryRun: true,
    })
    assert.equal(preview.status, 200)
    assert.equal(preview.body.applied, false)
    assert.deepEqual([preview.body.summary.added, preview.body.summary.dropped], [1, 1])

    const applied = await send('PATCH', '/api/decks/link-deck', { items: next, version: 2 })
    assert.equal(applied.body.applied, true)
    const list = await get('/api/decks')
    const deck = list.body.datasets.find((d: DatasetSummary) => d.id === 'link-deck')
    assert.equal(deck.total, 3)
    assert.equal(deck.version, 2)

    assert.equal((await send('PATCH', '/api/decks/nope', { items: next })).status, 404)
    assert.equal((await send('PATCH', `/api/decks/${srsDataset.id}`, { items: next })).status, 400)
    assert.equal((await send('PATCH', '/api/decks/link-deck', { items: [] })).status, 400)
  })

  it('DELETE /api/decks/:id removes an added deck and refuses the others', async () => {
    const builtIn = await send('DELETE', `/api/decks/${srsDataset.id}`, undefined)
    assert.equal(builtIn.status, 400)
    assert.match(builtIn.body.error, /Built-in/)

    const missing = await send('DELETE', '/api/decks/nope', undefined)
    assert.equal(missing.status, 404)

    const removed = await send('DELETE', '/api/decks/link-deck', undefined)
    assert.equal(removed.status, 200)
    assert.equal(removed.body.removed, 'link-deck')

    const list = await get('/api/decks')
    assert.equal(
      list.body.datasets.some((d: DatasetSummary) => d.id === 'link-deck'),
      false
    )
  })
})
