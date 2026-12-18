import type {
  AnswerMode,
  AskKind,
  CardChange,
  DatasetConfig,
  DatasetItem,
  DatasetMode,
  DatasetSrsConfig,
} from '../types'
import { DECK_SCHEMA_VERSION, DEFAULT_UNIT, isValidDeckId } from './datasets'
import { DEFAULT_LESSON_SIZE } from './srs'

/** A deck bigger than this is refused: it would not fit comfortably in the browser's storage. */
export const MAX_DECK_ITEMS = 50_000

/** The part of a deck link that identifies it: http(s) only, without a `#fragment`. */
export function normalizeDeckUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return null
    }
    url.hash = ''
    return url.href
  } catch {
    return null
  }
}

/** A URL-safe id made from a name: "Kanji N5" becomes "kanji-n5". Names with no letters give "deck". */
export function slugifyDeckId(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'deck'
}

/** `wanted`, or `wanted-2`, `wanted-3`... when that id is already in use. */
export function uniqueDeckId(wanted: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  if (!used.has(wanted)) {
    return wanted
  }
  for (let n = 2; ; n++) {
    const candidate = `${wanted}-${n}`
    if (!used.has(candidate)) {
      return candidate
    }
  }
}

/** Why a deck id cannot be used, or null when it can. `taken` holds the ids already in use. */
export function deckIdProblem(
  id: string,
  taken: Iterable<string>,
  names?: Map<string, string>
): string | null {
  if (!isValidDeckId(id)) {
    return 'Use lowercase letters, numbers and hyphens.'
  }
  const used = new Set(taken)
  if (!used.has(id)) {
    return null
  }
  const owner = names?.get(id)
  return owner ? `Already used by ${owner}.` : 'Already used by another deck.'
}

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** What a link points at: a bare list of cards, or a deck description that names its cards file. */
export type DeckDocument =
  | { kind: 'items'; items: unknown[] }
  | { kind: 'deck'; entry: Raw; file: string }
  | { kind: 'invalid' }

export function parseDeckDocument(json: unknown): DeckDocument {
  if (Array.isArray(json)) {
    return { kind: 'items', items: json }
  }
  if (isRaw(json) && typeof json.file === 'string' && json.file.trim()) {
    return { kind: 'deck', entry: json, file: json.file.trim() }
  }
  return { kind: 'invalid' }
}

/** `problem` explains in plain words why the cards cannot be used, or is null when they can. */
export interface ReadItems {
  items: DatasetItem[]
  problem: string | null
}

const words = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '')
    : []

/**
 * Check and clean a deck's cards. Each needs `characters`; readings, meanings, level, audio and
 * `key` are optional. `resolveAudio` turns a relative audio path into a full link.
 */
export function readItems(raw: unknown, resolveAudio: (path: string) => string): ReadItems {
  if (!Array.isArray(raw)) {
    return { items: [], problem: 'The cards must be a list.' }
  }
  if (raw.length === 0) {
    return { items: [], problem: 'The file has no cards.' }
  }
  if (raw.length > MAX_DECK_ITEMS) {
    return {
      items: [],
      problem: `The file has ${raw.length.toLocaleString('en-US')} cards; the most a deck can have is ${MAX_DECK_ITEMS.toLocaleString('en-US')}.`,
    }
  }

  const items: DatasetItem[] = []
  const keys = new Set<string>()
  for (const [index, entry] of raw.entries()) {
    const card = index + 1
    if (!isRaw(entry) || typeof entry.characters !== 'string' || !entry.characters.trim()) {
      return { items: [], problem: `Card ${card} has no "characters".` }
    }
    const item: DatasetItem = {
      characters: entry.characters.trim(),
      readings: words(entry.readings),
      meanings: words(entry.meanings),
      level:
        typeof entry.level === 'number' && Number.isInteger(entry.level) && entry.level > 0
          ? entry.level
          : 1,
      audio:
        typeof entry.audio === 'string' && entry.audio.trim()
          ? resolveAudio(entry.audio.trim())
          : null,
    }
    if (entry.type === 'character' || entry.type === 'vocabulary') {
      item.type = entry.type
    }
    if (typeof entry.key === 'string' && entry.key.trim()) {
      const key = entry.key.trim()
      if (keys.has(key)) {
        return { items: [], problem: `Cards ${card} and another share the key "${key}".` }
      }
      keys.add(key)
      item.key = key
    }
    items.push(item)
  }
  // Every card ends up with a key, so a newer version of the deck can find it again.
  const filled = cardKeys(items)
  for (const [index, item] of items.entries()) {
    item.key = filled[index]
  }
  return { items, problem: null }
}

/**
 * One stable key per card: its own `key`, or else its characters, with `#2`, `#3` for repeats.
 * Keyless decks can still be updated, though a card whose characters change counts as a new card.
 */
export function cardKeys(
  cards: ReadonlyArray<{ key?: string | null; characters: string }>
): string[] {
  const taken = new Set(cards.flatMap(card => (card.key ? [card.key] : [])))
  return cards.map(card => {
    if (card.key) {
      return card.key
    }
    let key = card.characters
    for (let n = 2; taken.has(key); n++) {
      key = `${card.characters}#${n}`
    }
    taken.add(key)
    return key
  })
}

/** The part of a stored card that an update compares and can change. */
export interface StoredCard {
  id: number
  key: string | null
  type: string
  level: number
  characters: string
  readings: readonly string[]
  meanings: readonly string[]
  audio: string | null
}

/** What a newer version of a deck changes: cards are matched by key, never by position. */
export interface DeckUpdatePlan {
  add: DatasetItem[]
  change: Array<{ id: number; item: DatasetItem }>
  remove: number[]
  unchanged: number
}

/** What a newer file changes about a stored card, field by field; empty when nothing differs. */
export function describeChanges(stored: StoredCard, item: DatasetItem): CardChange[] {
  const changes: CardChange[] = []
  if (stored.characters !== item.characters) {
    changes.push({ field: 'characters', before: [stored.characters], after: [item.characters] })
  }
  const type = item.type ?? 'vocabulary'
  if (stored.type !== type) {
    changes.push({ field: 'type', before: [stored.type], after: [type] })
  }
  if (!sameList(stored.meanings, item.meanings || [])) {
    changes.push({ field: 'meanings', before: [...stored.meanings], after: item.meanings || [] })
  }
  if (!sameList(stored.readings, item.readings || [])) {
    changes.push({ field: 'readings', before: [...stored.readings], after: item.readings || [] })
  }
  if (stored.level !== (item.level || 1)) {
    changes.push({
      field: 'level',
      before: [String(stored.level)],
      after: [String(item.level || 1)],
    })
  }
  if (stored.audio !== (item.audio || null)) {
    changes.push({
      field: 'audio',
      before: stored.audio ? [stored.audio] : [],
      after: item.audio ? [item.audio] : [],
    })
  }
  return changes
}

const sameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index])

function sameCard(stored: StoredCard, item: DatasetItem): boolean {
  return (
    stored.characters === item.characters &&
    stored.level === (item.level || 1) &&
    stored.type === (item.type ?? 'vocabulary') &&
    stored.audio === (item.audio || null) &&
    sameList(stored.readings, item.readings || []) &&
    sameList(stored.meanings, item.meanings || [])
  )
}

export function planDeckUpdate(
  stored: readonly StoredCard[],
  incoming: readonly DatasetItem[]
): DeckUpdatePlan {
  const storedKeys = cardKeys(stored)
  const byKey = new Map(stored.map((card, index) => [storedKeys[index], card]))
  const incomingKeys = cardKeys(incoming)
  const matched = new Set<string>()
  const plan: DeckUpdatePlan = { add: [], change: [], remove: [], unchanged: 0 }

  for (const [index, item] of incoming.entries()) {
    const key = incomingKeys[index]
    const card = byKey.get(key)
    if (!card) {
      plan.add.push({ ...item, key })
    } else {
      matched.add(key)
      if (sameCard(card, item)) {
        plan.unchanged += 1
      } else {
        plan.change.push({ id: card.id, item: { ...item, key } })
      }
    }
  }
  const leftover = stored.filter((_, index) => !matched.has(storedKeys[index]))
  pairEditedCards(plan, leftover)
  return plan
}

/** True when `key` is only the card's characters (`#2`, `#3` for repeats), so it was never chosen. */
function isDerivedKey(key: string | null, characters: string): boolean {
  if (key === null || key === characters) {
    return true
  }
  return key.startsWith(`${characters}#`) && /^\d+$/.test(key.slice(characters.length + 1))
}

const signature = (card: { readings?: readonly string[]; meanings?: readonly string[] }) =>
  (card.readings?.length ?? 0) + (card.meanings?.length ?? 0) === 0
    ? null
    : JSON.stringify([card.meanings ?? [], card.readings ?? []])

/**
 * A card with no key of its own is found by its characters, so fixing a typo in them would look
 * like one new card and one dropped card. Among the leftovers, pair a new and a dropped card when
 * both have only derived keys and the same meanings and readings, and exactly one of each does.
 * Cards with a chosen `key` are never paired: their key is the answer.
 */
function pairEditedCards(plan: DeckUpdatePlan, leftover: readonly StoredCard[]): void {
  const dropped = new Map<string, StoredCard[]>()
  for (const card of leftover) {
    const key = signature(card)
    if (key !== null && isDerivedKey(card.key, card.characters)) {
      dropped.set(key, [...(dropped.get(key) ?? []), card])
    }
  }
  const added = new Map<string, DatasetItem[]>()
  for (const item of plan.add) {
    const key = signature(item)
    if (key !== null && isDerivedKey(item.key ?? null, item.characters)) {
      added.set(key, [...(added.get(key) ?? []), item])
    }
  }
  const paired = new Set<DatasetItem>()
  const gone = new Set<number>()
  for (const [key, cards] of dropped) {
    const items = added.get(key)
    if (cards.length === 1 && items?.length === 1) {
      plan.change.push({ id: cards[0].id, item: items[0] })
      paired.add(items[0])
      gone.add(cards[0].id)
    }
  }
  plan.add = plan.add.filter(item => !paired.has(item))
  plan.remove = leftover.filter(card => !gone.has(card.id)).map(card => card.id)
}

/** What the cards of a deck have, which decides what can be asked. */
export interface ItemStats {
  count: number
  withMeanings: number
  withReadings: number
  withAudio: number
}

export function describeItems(items: readonly DatasetItem[]): ItemStats {
  return {
    count: items.length,
    withMeanings: items.filter(item => (item.meanings?.length ?? 0) > 0).length,
    withReadings: items.filter(item => item.readings.length > 0).length,
    withAudio: items.filter(item => item.audio).length,
  }
}

/** The questions the cards can support: one only when every card has it. */
export function askableKinds(stats: ItemStats): AskKind[] {
  const kinds: AskKind[] = []
  if (stats.count > 0 && stats.withMeanings === stats.count) {
    kinds.push('meaning')
  }
  if (stats.count > 0 && stats.withReadings === stats.count) {
    kinds.push('reading')
  }
  return kinds
}

export interface DeckChoices {
  id: string
  name: string
  language: string
  unit: string
  mode: DatasetMode
  ask: AskKind[]
  answer: AnswerMode
}

/** One character to stand for a deck that does not name its own: the first of its first card. */
export function firstGlyph(items: readonly DatasetItem[]): string | undefined {
  const first = items[0]?.characters
  return first ? [...first][0] : undefined
}

/** The registry entry for a deck the person added; `file` is where its cards came from. */
export function deckEntry(
  choices: DeckChoices,
  file: string,
  declared: {
    description?: string
    glyph?: string
    version?: number
    srs?: DatasetSrsConfig
  } = {}
): DatasetConfig {
  return {
    id: choices.id,
    schemaVersion: DECK_SCHEMA_VERSION,
    name: choices.name.trim(),
    language: choices.language,
    file,
    mode: choices.mode,
    unit: choices.unit.trim().toLowerCase() || DEFAULT_UNIT,
    version: declared.version ?? 1,
    ...(declared.description ? { description: declared.description } : {}),
    ...(declared.glyph ? { display: { glyph: declared.glyph } } : {}),
    answer: { default: choices.answer, allowed: ['type', 'check'] },
    ask: choices.ask,
    ...(choices.mode === 'srs'
      ? { srs: { lessonSize: DEFAULT_LESSON_SIZE, ...declared.srs } }
      : {}),
  }
}
