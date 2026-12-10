import type {
  AnswerMode,
  AskKind,
  DatasetConfig,
  DatasetMode,
  DatasetSrsConfig,
  ItemType,
} from '../types'
import { parseDuration, stepOrderProblem } from './srs'

/** New words per lesson when a deck does not say. */
export const DEFAULT_LESSON_SIZE = 5
const MAX_LESSON_SIZE = 20
const DEFAULT_PRACTICE_LENGTHS: Array<'all' | number> = [10, 20, 50, 'all']

/** Deck ids appear in URLs and storage keys: lowercase words joined by hyphens. */
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const LANGUAGE_PATTERN = /^[a-z]{2,3}(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?$/i

const MODES: readonly DatasetMode[] = ['practice', 'srs']
const TYPES: readonly ItemType[] = ['character', 'vocabulary']
const ANSWER_MODES: readonly AnswerMode[] = ['type', 'check']
const ASK_KINDS: readonly AskKind[] = ['meaning', 'reading']

type Raw = Record<string, unknown>
type Warn = (message: string) => void

export interface NormalizedDataset {
  /** Null when the entry cannot be used; `warnings` says why. */
  dataset: DatasetConfig | null
  warnings: string[]
}

export interface NormalizedRegistry {
  datasets: DatasetConfig[]
  warnings: string[]
}

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): value is T =>
  typeof value === 'string' && allowed.some(entry => entry === value)

const compact = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T

/** The distinct entries of a declared list that are allowed, in the order given. */
function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
  warn: Warn
): T[] {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value)) {
    warn(`${path} must list only: ${allowed.join(', ')}.`)
    return []
  }
  const valid = [...new Set(value.filter(entry => oneOf(entry, allowed)))]
  if (valid.length !== value.length) {
    warn(`${path} must list only: ${allowed.join(', ')}.`)
  }
  return valid
}

function normalizeLanguage(value: unknown, warn: Warn): string {
  const tag = text(value)
  if (LANGUAGE_PATTERN.test(tag)) {
    return tag
  }
  warn('language must be a BCP-47 tag such as "ko" or "zh-Hans"; using "und".')
  return 'und'
}

function normalizeVersion(value: unknown, warn: Warn): number {
  if (value === undefined) {
    return 1
  }
  if (isCount(value)) {
    return value
  }
  warn('version must be a whole number from 1; using 1.')
  return 1
}

function normalizeAnswer(value: unknown, warn: Warn): NonNullable<DatasetConfig['answer']> {
  const source = isRaw(value) ? value : {}
  const declared = pick(source.allowed, ANSWER_MODES, 'answer.allowed', warn)
  const allowed = declared.length > 0 ? declared : [...ANSWER_MODES]
  const fallback = allowed.includes('type') ? 'type' : allowed[0]

  if (source.default === undefined) {
    return { default: fallback, allowed }
  }
  if (oneOf(source.default, allowed)) {
    return { default: source.default, allowed }
  }
  warn(`answer.default must be one of: ${allowed.join(', ')}; using "${fallback}".`)
  return { default: fallback, allowed }
}

function normalizeAsk(value: unknown, warn: Warn): AskKind[] | undefined {
  const ask = pick(value, ASK_KINDS, 'ask', warn)
  return ask.length > 0 ? ask : undefined
}

function normalizePracticeLengths(value: unknown, warn: Warn): Array<'all' | number> {
  if (value === undefined) {
    return [...DEFAULT_PRACTICE_LENGTHS]
  }
  if (!Array.isArray(value)) {
    warn('practice.lengths must hold whole numbers from 1, or "all", without repeats.')
    return [...DEFAULT_PRACTICE_LENGTHS]
  }
  const counts = [...new Set(value.filter(isCount))].sort((a, b) => a - b)
  const lengths = value.includes('all') ? [...counts, 'all' as const] : counts
  if (lengths.length !== value.length) {
    warn('practice.lengths must hold whole numbers from 1, or "all", without repeats.')
  }
  return lengths.length > 0 ? lengths : [...DEFAULT_PRACTICE_LENGTHS]
}

function normalizePractice(value: unknown, warn: Warn): NonNullable<DatasetConfig['practice']> {
  const source = isRaw(value) ? value : {}
  const lengths = normalizePracticeLengths(source.lengths, warn)
  const wanted = source.length

  if (wanted === undefined || wanted === 'endless') {
    return { length: 'endless', lengths }
  }
  if (lengths.some(length => length === wanted)) {
    return { length: wanted as 'all' | number, lengths }
  }
  warn('practice.length must be "endless" or one of practice.lengths; using "endless".')
  return { length: 'endless', lengths }
}

function normalizeLessonSize(value: unknown, warn: Warn): number {
  if (value === undefined) {
    return DEFAULT_LESSON_SIZE
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    warn(
      `srs.lessonSize must be a number from 1 to ${MAX_LESSON_SIZE}; using ${DEFAULT_LESSON_SIZE}.`
    )
    return DEFAULT_LESSON_SIZE
  }
  const size = Math.min(MAX_LESSON_SIZE, Math.max(1, Math.round(value)))
  if (size !== value) {
    warn(`srs.lessonSize must be a whole number from 1 to ${MAX_LESSON_SIZE}; using ${size}.`)
  }
  return size
}

/** Why a deck's declared steps cannot be used: an unreadable interval, or steps that do not get longer. */
function stepsProblem(value: unknown): string | null {
  const stages = isRaw(value) ? value.stages : undefined
  if (stages === undefined) {
    return null
  }
  if (!Array.isArray(stages)) {
    return 'srs.stages must be a list of steps.'
  }
  const steps: Array<{ name: string; interval: number }> = []
  for (const [index, stage] of stages.entries()) {
    try {
      steps.push({
        name: text(stage?.name) || `Step ${index + 1}`,
        interval: parseDuration(stage?.interval),
      })
    } catch (error) {
      return `Step ${index + 1}: ${error instanceof Error ? error.message : String(error)}`
    }
  }
  return stepOrderProblem(steps)
}

/** Lapse and labels are validated when the SRS config is seeded. */
function normalizeSrs(value: unknown, warn: Warn): DatasetSrsConfig {
  const source = isRaw(value) ? value : {}
  return { ...source, lessonSize: normalizeLessonSize(source.lessonSize, warn) }
}

/**
 * Validate one registry entry and fill in defaults. Unknown keys are kept so newer decks load
 * in older apps; invalid optional values are clamped with a warning, never an error.
 */
export function normalizeDataset(raw: unknown, fallbackLabel = 'deck'): NormalizedDataset {
  const warnings: string[] = []
  const skip = (reason: string): NormalizedDataset => {
    warnings.push(`Skipped ${fallbackLabel}: ${reason}`)
    return { dataset: null, warnings }
  }

  if (!isRaw(raw)) {
    return skip('it must be an object.')
  }
  const id = text(raw.id)
  if (!ID_PATTERN.test(id)) {
    return skip(`id must be lowercase letters, digits and hyphens (got '${id}').`)
  }
  const label = `Deck '${id}'`
  const name = text(raw.name)
  const file = text(raw.file)
  if (!name || !file) {
    return skip(`'${id}' needs a name and a file.`)
  }
  const mode = raw.mode
  const type = raw.type
  if (!oneOf(mode, MODES) || !oneOf(type, TYPES)) {
    return skip(`'${id}' needs a mode (practice or srs) and a type (character or vocabulary).`)
  }
  const problem = mode === 'srs' ? stepsProblem(raw.srs) : null
  if (problem) {
    return skip(`'${id}' has review steps that cannot be used. ${problem}`)
  }
  const warn: Warn = message => warnings.push(`${label}: ${message}`)

  const rest: Raw = { ...raw }
  delete rest.practice
  delete rest.srs
  const glyph = isRaw(raw.display) ? text(raw.display.glyph) : ''

  const dataset = compact({
    ...rest,
    id,
    name,
    file,
    mode,
    type,
    language: normalizeLanguage(raw.language, warn),
    version: normalizeVersion(raw.version, warn),
    description: text(raw.description) || undefined,
    display: glyph ? { glyph } : undefined,
    answer: normalizeAnswer(raw.answer, warn),
    ask: normalizeAsk(raw.ask, warn),
    practice: mode === 'practice' ? normalizePractice(raw.practice, warn) : undefined,
    srs: mode === 'srs' ? normalizeSrs(raw.srs, warn) : undefined,
  }) as unknown as DatasetConfig

  return { dataset, warnings }
}

/** Normalize every entry; a duplicate id is skipped (the first one wins) with a warning. */
export function normalizeRegistry(entries: readonly unknown[]): NormalizedRegistry {
  const datasets: DatasetConfig[] = []
  const warnings: string[] = []
  const seen = new Set<string>()

  for (const [index, entry] of entries.entries()) {
    const result = normalizeDataset(entry, `entry #${index + 1}`)
    warnings.push(...result.warnings)
    if (!result.dataset) {
      continue
    }
    if (seen.has(result.dataset.id)) {
      warnings.push(`Skipped deck '${result.dataset.id}': another deck already uses that id.`)
      continue
    }
    seen.add(result.dataset.id)
    datasets.push(result.dataset)
  }

  return { datasets, warnings }
}
