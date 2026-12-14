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
 * The dataset ids come from the running registry (/api/datasets), so the tests
 * are data-driven and don't hard-code any dataset name.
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

  const response = await fetch(`${BASE}/api/datasets`)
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
  return { status: res.status, body: await res.json() }
}

async function post(pathname: string, payload: unknown): Promise<{ status: number; body: any }> {
  return send('POST', pathname, payload)
}

describe('API - stats & datasets', () => {
  it('GET /api/stats returns per-dataset stats', async () => {
    const { status, body } = await get('/api/stats')
    assert.equal(status, 200)
    assert.ok(Array.isArray(body.datasets))
    assert.ok(body.datasets.length >= 1)
  })

  it('GET /api/datasets lists exactly the configured datasets', async () => {
    const { status, body } = await get('/api/datasets')
    assert.equal(status, 200)
    assert.ok(Array.isArray(body.datasets))
    assert.deepEqual(
      body.datasets.map((d: DatasetSummary) => d.id).sort(),
      datasets.map(d => d.id).sort()
    )
    const srs = body.datasets.find((d: DatasetSummary) => d.id === srsDataset.id)
    assert.equal(srs.mode, 'srs')
    assert.ok(srs.total > 0)
    assert.ok(Array.isArray(srs.stages))
  })
})

describe('API - practice (any dataset) and answer grading', () => {
  let first: any

  it('GET /api/practice/items?dataset= returns the dataset items', async () => {
    const { status, body } = await get(`/api/practice/items?dataset=${srsDataset.id}`)
    assert.equal(status, 200)
    assert.ok(body.items.length > 0)
    first = body.items[0]
    assert.equal(first.type, 'vocabulary')
    assert.ok(Array.isArray(first.readings))
  })

  it('GET /api/practice/items without a dataset is rejected', async () => {
    const { status } = await get('/api/practice/items')
    assert.equal(status, 400)
  })

  it('POST /api/practice/answer grades a reading', async () => {
    const guess = first.readings[0]
    const { status, body } = await post('/api/practice/answer', { item_id: first.id, input: guess })
    assert.equal(status, 200)
    assert.equal(body.correct, true)
    assert.ok(Array.isArray(body.accepted))
    assert.ok(body.accepted.includes(guess))
  })

  it('POST /api/practice/answer rejects an unknown item', async () => {
    const { status } = await post('/api/practice/answer', { item_id: 999_999_999, input: 'x' })
    assert.equal(status, 404)
  })
})

describe('API - vocab, lesson, review flow', () => {
  it('POST /api/vocab adds a new word and bumps totals', async () => {
    const before = await get('/api/stats')
    const total = before.body.datasets.find((d: DatasetSummary) => d.id === srsDataset.id).total
    const { status, body } = await post('/api/vocab', {
      characters: '가',
      meanings: ['To go'],
      readings: ['ga'],
      level: 1,
      dataset: srsDataset.id,
    })
    assert.equal(status, 201)
    assert.ok(body.id > 0)
    const after = body.stats.datasets.find((d: DatasetSummary) => d.id === srsDataset.id)
    assert.equal(after.total, total + 1)
  })

  it('POST /api/vocab without a dataset is rejected', async () => {
    const { status } = await post('/api/vocab', {
      characters: '가',
      meanings: ['To go'],
      readings: ['ga'],
      level: 1,
    })
    assert.equal(status, 400)
  })

  it('runs a lesson -> complete -> review -> answer cycle', async () => {
    // Start a lesson (5 fresh words).
    const lesson = await get(`/api/lesson/start?dataset=${srsDataset.id}&limit=5`)
    assert.equal(lesson.status, 200)
    assert.equal(lesson.body.items.length, 5)
    const ids: number[] = lesson.body.items.map((i: any) => i.id)
    for (const it of lesson.body.items) {
      assert.equal(it.type, 'vocabulary')
      assert.ok(it.characters)
    }

    // Complete the lesson -> they become due for review.
    const complete = await post('/api/lesson/complete', { item_ids: ids })
    assert.equal(complete.status, 200)
    assert.equal(complete.body.learned, 5)

    // They should now be due.
    const review = await get(`/api/review/start?dataset=${srsDataset.id}&limit=20`)
    assert.equal(review.status, 200)
    assert.ok(review.body.due.length >= 5)

    // A review takes at most `limit` items, oldest due first; without a limit it takes every due item.
    const limited = await get(`/api/review/start?dataset=${srsDataset.id}&limit=2`)
    assert.equal(limited.body.due.length, 2)
    const unlimited = await get(`/api/review/start?dataset=${srsDataset.id}`)
    assert.equal(unlimited.body.due.length, review.body.due.length)
    const first: Card = review.body.due.find((d: Card) => ids.includes(d.id))
    assert.ok(first)

    // Answer with the correct reading (grade only - does not schedule yet).
    const guess = first.readings[0]
    const ans = await post('/api/review/answer', {
      item_id: first.id,
      input: guess,
      question_type: 'reading',
    })
    assert.equal(ans.status, 200)
    assert.equal(ans.body.correct, true)
    assert.equal(ans.body.expected, first.readings.join(', '))
    assert.equal(ans.body.item.srs_stage, 0)

    // Scheduling is a separate step: a correct review advances the stage.
    const scheduled = await post('/api/review/schedule', { item_id: first.id, correct: true })
    assert.equal(scheduled.status, 200)
    assert.equal(scheduled.body.item.srs_stage, 1)
    assert.equal(scheduled.body.item.stage_name, 'Step 2')
  })
})

describe('API - practice answers', () => {
  it('grades the reading by default and the meaning when the card asks it', async () => {
    const items = await get(`/api/practice/items?dataset=${srsDataset.id}&limit=5`)
    const word: Card = items.body.items.find((i: Card) => i.meanings.length && i.readings.length)
    assert.ok(word)

    const reading = await post('/api/practice/answer', {
      item_id: word.id,
      input: word.readings[0],
    })
    assert.equal(reading.body.correct, true)
    const meaningAnswer = await post('/api/practice/answer', {
      item_id: word.id,
      input: word.meanings[0],
    })
    assert.equal(meaningAnswer.body.correct, false)

    const meaning = await post('/api/practice/answer', {
      item_id: word.id,
      input: word.meanings[0],
      question_type: 'meaning',
    })
    assert.equal(meaning.body.correct, true)
    assert.deepEqual(meaning.body.accepted, word.meanings)

    const bad = await post('/api/practice/answer', {
      item_id: word.id,
      input: 'x',
      question_type: 'nonsense',
    })
    assert.equal(bad.status, 400)
  })
})

describe('API - self-grade cards (nothing to type)', () => {
  it('review asks a self-grade question and grades accept/reject', async () => {
    const seenDataset = datasets.find(d => d.id === 'seen')
    assert.ok(seenDataset, 'seen fixture dataset is registered')

    // Learn the seen cards so they become due for review.
    const lesson = await get(`/api/lesson/start?dataset=seen`)
    assert.equal(lesson.status, 200)
    assert.equal(lesson.body.items.length, 2)
    const ids: number[] = lesson.body.items.map((i: any) => i.id)
    const complete = await post('/api/lesson/complete', { item_ids: ids })
    assert.equal(complete.body.learned, 2)

    const review = await get(`/api/review/start?dataset=seen&limit=20`)
    assert.equal(review.status, 200)
    assert.equal(review.body.due.length, 2)
    const due: Card = review.body.due[0]
    assert.deepEqual(due.readings, [])
    assert.deepEqual(due.meanings, [])

    // Accept ("got it") -> graded correct, then scheduled to advance.
    const accept = await post('/api/review/answer', {
      item_id: due.id,
      input: '',
      question_type: 'self-grade',
      recalled: true,
    })
    assert.equal(accept.status, 200)
    assert.equal(accept.body.correct, true)
    assert.equal(accept.body.item.srs_stage, 0)

    const acceptScheduled = await post('/api/review/schedule', { item_id: due.id, correct: true })
    assert.equal(acceptScheduled.status, 200)
    assert.ok(acceptScheduled.body.item.srs_stage >= 1)

    // Reject ("not yet") -> graded incorrect, then scheduled to reset.
    const other: Card = review.body.due.find((d: Card) => d.id !== due.id)
    const reject = await post('/api/review/answer', {
      item_id: other.id,
      input: '',
      question_type: 'self-grade',
      recalled: false,
    })
    assert.equal(reject.status, 200)
    assert.equal(reject.body.correct, false)
    assert.equal(reject.body.item.srs_stage, 0)

    const rejectScheduled = await post('/api/review/schedule', {
      item_id: other.id,
      correct: false,
    })
    assert.equal(rejectScheduled.status, 200)
    assert.equal(rejectScheduled.body.item.srs_stage, 0)
  })
})

describe('API - two-part review staging', () => {
  it('grades reading + meaning without scheduling, then advances once both are correct', async () => {
    const review = await get(`/api/review/start?dataset=${srsDataset.id}&limit=20`)
    assert.equal(review.status, 200)
    const due: Card = review.body.due.find(
      (d: Card) => d.readings.length > 0 && d.meanings.length > 0
    )
    assert.ok(due, 'expected a due vocabulary item with both reading and meaning')

    // Reading correct -> graded correct, but the item is not scheduled yet.
    const reading = await post('/api/review/answer', {
      item_id: due.id,
      input: due.readings[0],
      question_type: 'reading',
    })
    assert.equal(reading.status, 200)
    assert.equal(reading.body.correct, true)
    const before = reading.body.item.srs_stage

    // Meaning correct -> still not scheduled (the client decides the combined result).
    const meaning = await post('/api/review/answer', {
      item_id: due.id,
      input: due.meanings[0],
      question_type: 'meaning',
    })
    assert.equal(meaning.status, 200)
    assert.equal(meaning.body.correct, true)
    assert.equal(meaning.body.item.srs_stage, before, 'grading must not schedule')

    // The client reports "both correct" -> advance one stage.
    const scheduled = await post('/api/review/schedule', { item_id: due.id, correct: true })
    assert.equal(scheduled.status, 200)
    assert.equal(scheduled.body.item.srs_stage, before + 1)
  })

  it('resets an item to Step 1 when the client reports a miss', async () => {
    const review = await get(`/api/review/start?dataset=${srsDataset.id}&limit=20`)
    const due: Card = review.body.due.find(
      (d: Card) => d.readings.length > 0 && d.meanings.length > 0
    )
    assert.ok(due, 'expected a due vocabulary item with both reading and meaning')

    // Advance it first so the reset (non-zero -> zero) is observable.
    await post('/api/review/schedule', { item_id: due.id, correct: true })

    // A not-yet reading answer is graded incorrect; the client then schedules a reset.
    const notYet = await post('/api/review/answer', {
      item_id: due.id,
      input: 'zzzzzz',
      question_type: 'reading',
    })
    assert.equal(notYet.status, 200)
    assert.equal(notYet.body.correct, false)

    const scheduled = await post('/api/review/schedule', { item_id: due.id, correct: false })
    assert.equal(scheduled.status, 200)
    assert.equal(scheduled.body.item.srs_stage, 0)
    assert.equal(scheduled.body.item.stage_name, 'Step 1')
  })
})

describe('API - saving review steps', () => {
  const stepsUrl = () => `/api/datasets/${srsDataset.id}/srs`
  const asInput = (stage: { id: number; name: string; interval: number }) => ({
    id: stage.id,
    name: stage.name,
    interval: `${stage.interval / 60000}m`,
  })

  it('reads, then adds, edits and removes a step in saves of the whole ladder', async () => {
    const before = await get(stepsUrl())
    assert.equal(before.status, 200)
    const ladder = before.body.stages.map(asInput)

    const added = await send('PUT', stepsUrl(), {
      steps: [...ladder, { name: 'Test Stage', interval: '30d', color: 'sea' }],
    })
    assert.equal(added.status, 200)
    assert.equal(added.body.stages.length, ladder.length + 1)
    const stage = added.body.stages[added.body.stages.length - 1]
    assert.equal(stage.name, 'Test Stage')
    assert.equal(stage.interval, 30 * 24 * 60 * 60 * 1000)

    const edited = await send('PUT', stepsUrl(), {
      steps: [...ladder, { id: stage.id, name: 'Renamed Stage', interval: '40d' }],
    })
    assert.equal(edited.status, 200)
    const renamed = edited.body.stages.find((entry: { id: number }) => entry.id === stage.id)
    assert.equal(renamed.name, 'Renamed Stage')
    assert.equal(renamed.interval, 40 * 24 * 60 * 60 * 1000)

    const impact = await get(`${stepsUrl()}/stages/${stage.id}/impact`)
    assert.equal(impact.status, 200)
    assert.equal(impact.body.learning, 0)
    assert.equal(impact.body.due, 0)

    const removed = await send('PUT', stepsUrl(), {
      steps: ladder,
      removals: { [stage.id]: { action: 'reset-new' } },
    })
    assert.equal(removed.status, 200)
    assert.equal(removed.body.stages.length, ladder.length)
  })

  it('rejects a step that does not wait longer than the one before, and saves nothing', async () => {
    const before = await get(stepsUrl())
    const ladder = before.body.stages.map(asInput)

    const equal = await send('PUT', stepsUrl(), {
      steps: [...ladder, { name: 'Same', interval: ladder[ladder.length - 1].interval }],
    })
    assert.equal(equal.status, 400)
    assert.match(equal.body.error, /Step \d+ "Same" must come back later than step \d+/)

    const shorter = await send('PUT', stepsUrl(), {
      steps: [{ ...ladder[0], interval: '1000d' }, ...ladder.slice(1)],
    })
    assert.equal(shorter.status, 400)

    const after = await get(stepsUrl())
    assert.deepEqual(after.body.stages, before.body.stages)
  })

  it('asks what happens to the words of a step that is left out', async () => {
    const ladder = (await get(stepsUrl())).body.stages.map(asInput)
    const response = await send('PUT', stepsUrl(), { steps: ladder.slice(1) })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /Say what happens to the words/)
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

    const list = await get('/api/datasets')
    const deck = list.body.datasets.find((d: DatasetSummary) => d.id === 'link-deck')
    assert.equal(deck.total, 2)
    assert.equal(deck.unit, 'words')
    assert.equal(deck.origin, 'https://example.org/link-deck.json')
    const builtIn = list.body.datasets.find((d: DatasetSummary) => d.id === srsDataset.id)
    assert.equal(builtIn.source, 'builtin')

    const cards = await get('/api/practice/items?dataset=link-deck')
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
    const before = (await get('/api/datasets')).body.datasets.length
    for (const bad of [
      { ...request, entry: { ...entry, id: 'a' }, origin: 'https://example.org/a', items: [] },
      { ...request, entry: { ...entry, id: 'b' }, origin: 'https://example.org/b', items: [{}] },
      { ...request, entry: { ...entry, id: 'c' }, origin: 'ftp://example.org/c' },
      { ...request, entry: { ...entry, id: 'Not Valid' }, origin: 'https://example.org/d' },
    ]) {
      assert.equal((await post('/api/decks', bad)).status, 400)
    }
    assert.equal((await get('/api/datasets')).body.datasets.length, before)
  })

  it('POST /api/decks/:id/update previews, then applies, a newer copy', async () => {
    const next = [
      items[0],
      { characters: 'gracias', meanings: ['thanks'], readings: [], level: 1, audio: null },
    ]

    const preview = await post('/api/decks/link-deck/update', { items: next, dryRun: true })
    assert.equal(preview.status, 200)
    assert.equal(preview.body.applied, false)
    assert.deepEqual([preview.body.summary.added, preview.body.summary.dropped], [1, 1])

    const applied = await post('/api/decks/link-deck/update', { items: next, version: 2 })
    assert.equal(applied.body.applied, true)
    const list = await get('/api/datasets')
    const deck = list.body.datasets.find((d: DatasetSummary) => d.id === 'link-deck')
    assert.equal(deck.total, 3)
    assert.equal(deck.version, 2)

    assert.equal((await post('/api/decks/nope/update', { items: next })).status, 404)
    assert.equal((await post(`/api/decks/${srsDataset.id}/update`, { items: next })).status, 400)
    assert.equal((await post('/api/decks/link-deck/update', { items: [] })).status, 400)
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

    const list = await get('/api/datasets')
    assert.equal(
      list.body.datasets.some((d: DatasetSummary) => d.id === 'link-deck'),
      false
    )
  })
})
