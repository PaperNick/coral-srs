import {
  askableKinds,
  describeItems,
  normalizeDeckUrl,
  parseDeckDocument,
  readItems,
} from '@shared/domain'
import type { ItemStats } from '@shared/domain'
import type { AnswerMode, AskKind, DatasetItem, DatasetMode, DatasetSrsConfig } from '@shared/types'

/** The part of `fetch` used here; easy to fake in tests. */
export type FetchLike = (url: string) => Promise<Response>

export type LinkProblem =
  'bad-link' | 'unreachable' | 'status' | 'not-json' | 'not-a-deck' | 'bad-cards'

/** A link that cannot become a deck. `message` says what is wrong in plain words; `hint` what to try. */
export class DeckLinkError extends Error {
  constructor(
    readonly problem: LinkProblem,
    message: string,
    readonly hint?: string
  ) {
    super(message)
    this.name = 'DeckLinkError'
  }
}

/** What the deck file says about itself; everything but `id` may be missing. */
export interface DeckDeclared {
  id: string | null
  name?: string
  language?: string
  unit?: string
  mode?: DatasetMode
  ask?: AskKind[]
  answer?: AnswerMode
  srs?: DatasetSrsConfig
  description?: string
  glyph?: string
  version?: number
}

/** `origin` is the normalized link identifying an added deck; `itemsUrl` is where its cards came from. */
export interface LoadedDeck {
  origin: string
  itemsUrl: string
  declared: DeckDeclared
  items: DatasetItem[]
  stats: ItemStats
}

const isRaw = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined

function declaredFrom(entry: Record<string, unknown>): DeckDeclared {
  const ask = Array.isArray(entry.ask)
    ? [
        ...new Set(
          entry.ask.filter((kind): kind is AskKind => kind === 'meaning' || kind === 'reading')
        ),
      ]
    : []
  const answer = isRaw(entry.answer) ? entry.answer.default : undefined
  const display = isRaw(entry.display) ? entry.display : {}
  const srs = isRaw(entry.srs) ? ({ ...entry.srs } as DatasetSrsConfig) : undefined
  return {
    id: str(entry.id) ?? null,
    name: str(entry.name),
    language: str(entry.language),
    unit: str(entry.unit),
    mode: entry.mode === 'srs' || entry.mode === 'practice' ? entry.mode : undefined,
    ask: ask.length > 0 ? ask : undefined,
    answer: answer === 'type' || answer === 'check' ? answer : undefined,
    ...(srs ? { srs } : {}),
    description: str(entry.description),
    glyph: str(display.glyph),
    version:
      typeof entry.version === 'number' && Number.isInteger(entry.version) && entry.version > 0
        ? entry.version
        : undefined,
  }
}

async function fetchJson(url: string, fetchImpl: FetchLike): Promise<unknown> {
  let response: Response
  try {
    response = await fetchImpl(url)
  } catch {
    throw new DeckLinkError(
      'unreachable',
      'We couldn’t read that link. The site did not answer, or it does not allow other apps to read the file.',
      'Check the address. If the file is yours, the site needs to allow reading from other sites (CORS). A file on GitHub or a public raw link works.'
    )
  }
  if (!response.ok) {
    throw new DeckLinkError(
      'status',
      `The site answered with an error (${response.status}).`,
      'Check the address.'
    )
  }
  try {
    return await response.json()
  } catch {
    throw new DeckLinkError('not-json', 'That link isn’t a JSON file.')
  }
}

const NOT_A_DECK = new DeckLinkError(
  'not-a-deck',
  'This isn’t a Coral SRS deck. It is valid JSON, but it has no cards we can read.',
  'A deck needs a list of cards, each with characters and meanings or readings.'
)

/**
 * Read a deck from a link and check it. The link may be a bare list of cards, or a deck description
 * whose `file` names the cards (relative to the link). Throws a `DeckLinkError` that explains what
 * is wrong; nothing is stored here.
 */
export async function loadDeck(
  link: string,
  fetchImpl: FetchLike = url => fetch(url)
): Promise<LoadedDeck> {
  const origin = normalizeDeckUrl(link)
  if (!origin) {
    throw new DeckLinkError(
      'bad-link',
      'That doesn’t look like a web link.',
      'It should start with https://.'
    )
  }

  const document = parseDeckDocument(await fetchJson(origin, fetchImpl))
  if (document.kind === 'invalid') {
    throw NOT_A_DECK
  }

  let itemsUrl = origin
  let declared: DeckDeclared = { id: null }
  let raw: unknown[]
  if (document.kind === 'deck') {
    declared = declaredFrom(document.entry)
    try {
      itemsUrl = new URL(document.file, origin).href
    } catch {
      throw NOT_A_DECK
    }
    const cards = await fetchJson(itemsUrl, fetchImpl)
    if (!Array.isArray(cards)) {
      throw NOT_A_DECK
    }
    raw = cards
  } else {
    raw = document.items
  }

  const { items, problem } = readItems(raw, path => new URL(path, itemsUrl).href)
  if (problem) {
    throw new DeckLinkError('bad-cards', problem)
  }
  const stats = describeItems(items)
  if (askableKinds(stats).length === 0) {
    throw new DeckLinkError(
      'bad-cards',
      'These cards have no meanings or readings, so there is nothing to ask.',
      'Every card needs a meaning, or every card needs a reading.'
    )
  }
  return { origin, itemsUrl, declared, items, stats }
}
