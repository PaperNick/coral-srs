import type { AnswerMode, AskKind, DatasetConfig, DatasetItem, DatasetMode } from '../types'
import { DEFAULT_LESSON_SIZE, DEFAULT_UNIT, isValidDeckId } from './datasets'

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
  return { items, problem: null }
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
  declared: { description?: string; glyph?: string; version?: number } = {}
): DatasetConfig {
  return {
    id: choices.id,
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
    ...(choices.mode === 'srs' ? { srs: { lessonSize: DEFAULT_LESSON_SIZE } } : {}),
  }
}
