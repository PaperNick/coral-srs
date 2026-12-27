import path from 'node:path'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import { open } from './db'
import {
  ConflictError,
  gradeCard,
  isDesiredRetention,
  NotFoundError,
  toCard,
} from '../../shared/domain'
import { isRating } from '../../shared/fsrs7'
import {
  ALL_DUE_LIMIT,
  normalizeAfterId,
  normalizeLimit,
  normalizeOffset,
} from '../../shared/storage'
import type { StoredItem } from '../../shared/storage/types'
import type {
  InstallDeckRequest,
  InstallDeckResponse,
  UpdateDeckRequest,
  ItemsResponse,
  LessonCompleteResponse,
  PracticeAnswerResponse,
  QuestionType,
  RateRequest,
  RateResponse,
  ReefResponse,
  ReviewStartResponse,
  VocabAddResponse,
} from '@shared/types'

const service = await open()
const BACKEND_PORT = process.env.BACKEND_PORT || 3000
const app = express()
const QUESTION_TYPES: readonly QuestionType[] = ['reading', 'meaning', 'self-grade']

// A deck added from a link arrives as one request with all its cards.
app.use(express.json({ limit: '50mb' }))

// Serve live data/static before the built frontend, which may contain stale copies.
const DATA_DIR = process.env.DATA_DIR || path.join(import.meta.dirname, '..', '..', 'data')
app.use('/static', express.static(path.join(DATA_DIR, 'static'), { maxAge: '1d' }))

// In production (after `npm run build`) serve the bundled React frontend.
const CLIENT_DIST = path.join(import.meta.dirname, '..', '..', 'frontend', 'dist')
app.use(express.static(CLIENT_DIST))

interface RateBody {
  rating?: unknown
  question_type?: string
  input?: unknown
  retention?: unknown
}

interface VocabAddBody {
  characters?: string
  meanings?: string[]
  readings?: string[]
  level?: number
}

interface LessonCompleteBody {
  item_ids?: number[]
  known_ids?: number[]
}

interface PracticeAnswerBody {
  input?: string
  question_type?: string
}

/** Parse an optional numeric query parameter, leaving absent values undefined. */
function queryNumber(value: unknown): number | undefined {
  return value === undefined ? undefined : Number(value)
}

/** Read the deck id from the route, responding with 400 when it is missing. */
function deckIdFrom(req: Request, res: Response): string | null {
  const id = req.params.id
  if (typeof id === 'string' && id) {
    return id
  }
  res.status(400).json({ error: 'deck id is required' })
  return null
}

/** Look up the item named in the route, responding with 400 or 404 when unusable. */
async function findItemOr404(req: Request, res: Response): Promise<StoredItem | null> {
  const itemId = Number(req.params.id)
  if (!Number.isInteger(itemId) || itemId <= 0) {
    res.status(400).json({ error: 'valid item id is required' })
    return null
  }
  const item = await service.getItem(itemId)
  if (item) {
    return item
  }
  res.status(404).json({ error: 'item not found' })
  return null
}

/** Validate a client-supplied question type, returning null when invalid. */
function parseQuestionType(value: unknown): QuestionType | null {
  return QUESTION_TYPES.includes(value as QuestionType) ? (value as QuestionType) : null
}

app.get('/api/decks', async (_req, res) => {
  res.json(await service.stats())
})

app.get('/api/decks/:id/items', async (req, res) => {
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  const offset = normalizeOffset(queryNumber(req.query.offset))
  const afterId = normalizeAfterId(queryNumber(req.query.afterId))
  const rawLimit = queryNumber(req.query.limit)
  const limit = rawLimit === undefined ? undefined : normalizeLimit(rawLimit)
  const body: ItemsResponse = {
    items: (await service.practiceItems(deckId, { afterId, offset, limit })).map(toCard),
  }
  res.json(body)
})

/** Add a single vocabulary item to a deck. */
app.post('/api/decks/:id/items', async (req, res) => {
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  const { characters, meanings, readings, level } = (req.body as VocabAddBody) || {}
  if (!characters) {
    res.status(400).json({ error: 'characters required' })
    return
  }
  const id = await service.addVocab({ characters, meanings, readings, level, dataset: deckId })
  const body: VocabAddResponse = { id, stats: await service.stats() }
  res.status(201).json(body)
})

/** Grade a practice answer. Reuses the same normalizer but never touches SRS. */
app.post('/api/items/:id/practice-answers', async (req, res) => {
  const item = await findItemOr404(req, res)
  if (!item) {
    return
  }
  const { input, question_type } = (req.body as PracticeAnswerBody) || {}
  // The question is the reading unless the card asks the meaning.
  const questionType = question_type === undefined ? 'reading' : parseQuestionType(question_type)
  if (!questionType) {
    res.status(400).json({ error: 'invalid question_type' })
    return
  }
  const { correct, accepted } = gradeCard(item, input ?? '', questionType)
  const body: PracticeAnswerResponse = { correct, accepted }
  res.json(body)
})

app.get('/api/decks/:id/lessons/next', async (req, res) => {
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  const body: ItemsResponse = { items: (await service.lessonItems(deckId)).map(toCard) }
  res.json(body)
})

/** Mark items as learned, due for review at once; already known ones go straight to the reef. */
app.post('/api/decks/:id/lessons', async (req, res) => {
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  const { item_ids = [], known_ids = [] } = (req.body ?? {}) as LessonCompleteBody
  const learnedCount = await service.learnItems(item_ids, deckId, known_ids)
  const body: LessonCompleteResponse = { learned: learnedCount }
  res.json(body)
})

app.get('/api/decks/:id/review-queue', async (req, res) => {
  // No limit means every due memory; a limit takes that many, oldest due first.
  const limit = Math.min(
    parseInt(String(req.query.limit ?? ''), 10) || ALL_DUE_LIMIT,
    ALL_DUE_LIMIT
  )
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  const retention = queryNumber(req.query.retention)
  const due = await service.startReview(deckId, {
    limit,
    retention: isDesiredRetention(retention) ? retention : undefined,
  })
  const body: ReviewStartResponse = { due }
  res.json(body)
})

/** Rate one memory of a word (1 Not yet, 2 Hard, 3 Got it, 4 Easy); the scheduler sets its next interval. */
app.post('/api/items/:id/reviews', async (req, res) => {
  const item = await findItemOr404(req, res)
  if (!item) {
    return
  }
  const body = (req.body as RateBody) || {}
  const question_type = parseQuestionType(body.question_type)
  if (!question_type) {
    res.status(400).json({ error: 'invalid question_type' })
    return
  }
  if (!isRating(body.rating)) {
    res.status(400).json({ error: 'rating must be 1, 2, 3 or 4' })
    return
  }
  const request: RateRequest = {
    rating: body.rating,
    question_type,
    input: typeof body.input === 'string' ? body.input : undefined,
    retention: typeof body.retention === 'number' ? body.retention : undefined,
  }
  try {
    const response: RateResponse = await service.rate(item.id, request)
    res.json(response)
  } catch (error) {
    sendError(res, error)
  }
})

app.get('/api/decks/:id/reef', async (req, res) => {
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  const body: ReefResponse = { words: await service.reefWords(deckId) }
  res.json(body)
})

/** Take a word out of the reef: it returns to the queue with its memories due now. */
app.delete('/api/items/:id/reef', async (req, res) => {
  const item = await findItemOr404(req, res)
  if (!item) {
    return
  }
  try {
    await service.requeueWord(item.id)
    res.status(204).end()
  } catch (error) {
    sendError(res, error)
  }
})

function sendError(res: Response, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  const status = error instanceof NotFoundError ? 404 : error instanceof ConflictError ? 409 : 400
  res.status(status).json({ error: message })
}

/** Add a deck from a link. The cards come in the body; the id and the link must both be new. */
app.post('/api/decks', async (req, res) => {
  try {
    const dataset = await service.installDeck((req.body as InstallDeckRequest) || {})
    const body: InstallDeckResponse = { dataset }
    res.status(201).json(body)
  } catch (error) {
    sendError(res, error)
  }
})

/** Apply a newer copy of an added deck (or preview it with `dryRun`); progress on kept cards stays. */
app.patch('/api/decks/:id', async (req, res) => {
  const deckId = deckIdFrom(req, res)
  if (!deckId) {
    return
  }
  try {
    res.json(await service.updateDeck(deckId, (req.body as UpdateDeckRequest) || { items: [] }))
  } catch (error) {
    sendError(res, error)
  }
})

/** Remove a deck that was added, with its progress. Built-in decks answer 400. */
app.delete('/api/decks/:id', async (req, res) => {
  try {
    const id = String(req.params.id ?? '')
    await service.removeDeck(id)
    res.json({ removed: id })
  } catch (error) {
    sendError(res, error)
  }
})

/** SPA fallback: serve the React bundle for any non-API GET (only if built). */
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/static')) {
    return next()
  }
  res.sendFile(path.join(CLIENT_DIST, 'index.html'), err => {
    if (err) {
      res
        .status(404)
        .send('Client not built. Run `npm run build` in frontend/, or use the Vite dev server.')
    }
  })
})

const server = app.listen(BACKEND_PORT, async () => {
  try {
    const stats = await service.stats()
    console.log(`Coral SRS running at http://localhost:${BACKEND_PORT}`)
    for (const ds of stats.datasets) {
      const extra =
        ds.mode === 'srs'
          ? `${ds.new} new, ${ds.learning} learning, ${ds.due} due`
          : `${ds.total} items`
      console.log(`  ${ds.name}: ${extra}`)
    }
    for (const warning of stats.warnings ?? []) {
      console.warn(`  Warning: ${warning}`)
    }
    console.log('Press Ctrl+C to stop.')
  } catch (error) {
    console.error('Failed to read startup stats:', error)
  }
})

/** Tear the server and database down cleanly on SIGINT/SIGTERM. */
function shutdown(signal: string) {
  console.log(`\n${signal} received - shutting down…`)
  server.close(async () => {
    try {
      await service.close()
    } catch (_) {}
    console.log('Server stopped.')
    process.exit(0)
  })
  setTimeout(() => process.exit(0), 3000).unref()
}

/** Stay attached to the terminal like `vite`: stop cleanly on Ctrl+C / SIGTERM. */
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => shutdown(signal))
}
