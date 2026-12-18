import type { AnswerMode, AskKind, DatasetConfig, DatasetMode, DatasetSrsConfig } from '../types'
import {
  DEFAULT_DESIRED_RETENTION,
  MAX_DESIRED_RETENTION,
  MIN_DESIRED_RETENTION,
} from '../fsrs7/constants'
import { PARAMETER_COUNT, parameterProblems } from '../fsrs7/parameters'
import {
  DEFAULT_LABELS,
  DEFAULT_LESSON_SIZE,
  DEFAULT_REEF_AFTER,
  formatDuration,
  isDesiredRetention,
  MAX_LESSON_SIZE,
  parseDuration,
} from './srs'

/** The deck-file schema version; kept at 1 during rapid development while the format still moves. */
export const DECK_SCHEMA_VERSION = 1

/** Deck ids appear in URLs and storage keys: lowercase words joined by hyphens. */
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const isValidDeckId = (id: string): boolean => ID_PATTERN.test(id)

const LANGUAGE_PATTERN = /^[a-z]{2,3}(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?$/i

const MODES: readonly DatasetMode[] = ['practice', 'srs']
const ANSWER_MODES: readonly AnswerMode[] = ['check', 'type']
const ASK_KINDS: readonly AskKind[] = ['meaning', 'reading']

type Raw = Record<string, unknown>
type Warn = (message: string) => void

/**
 * `dataset` is null when the entry cannot be used; `warnings` says why.
 */
export interface NormalizedDataset {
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

/** What the items are called after a count. Anything else is just "cards". */
export const DEFAULT_UNIT = 'cards'
const MAX_UNIT_LENGTH = 24

function normalizeUnit(value: unknown): string {
  const unit = text(value).toLowerCase()
  return unit && unit.length <= MAX_UNIT_LENGTH ? unit : DEFAULT_UNIT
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

function normalizeSchemaVersion(value: unknown, warn: Warn): number {
  if (value === undefined) {
    return DECK_SCHEMA_VERSION
  }
  if (!isCount(value)) {
    warn(`schemaVersion must be a whole number from 1; using ${DECK_SCHEMA_VERSION}.`)
    return DECK_SCHEMA_VERSION
  }
  if (value > DECK_SCHEMA_VERSION) {
    warn(
      `schemaVersion ${value} is newer than this app supports (${DECK_SCHEMA_VERSION}); loading it with the current format.`
    )
  }
  return value
}

function normalizeAnswer(value: unknown, warn: Warn): NonNullable<DatasetConfig['answer']> {
  const source = isRaw(value) ? value : {}
  const declared = pick(source.allowed, ANSWER_MODES, 'answer.allowed', warn)
  const allowed = declared.length > 0 ? declared : [...ANSWER_MODES]
  const fallback = allowed.includes('check') ? 'check' : allowed[0]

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

function normalizeRetention(value: unknown, warn: Warn): number {
  if (value === undefined) {
    return DEFAULT_DESIRED_RETENTION
  }
  if (isDesiredRetention(value)) {
    return value
  }
  warn(
    `srs.desiredRetention must be a number from ${MIN_DESIRED_RETENTION} to ${MAX_DESIRED_RETENTION}; using ${DEFAULT_DESIRED_RETENTION}.`
  )
  return DEFAULT_DESIRED_RETENTION
}

const DEFAULT_REEF_AFTER_TEXT = formatDuration(DEFAULT_REEF_AFTER)

function normalizeReefAfter(value: unknown, warn: Warn): string {
  if (value === undefined) {
    return DEFAULT_REEF_AFTER_TEXT
  }
  try {
    return formatDuration(parseDuration(value))
  } catch {
    warn(`srs.reefAfter must be a duration such as "60d"; using ${DEFAULT_REEF_AFTER_TEXT}.`)
    return DEFAULT_REEF_AFTER_TEXT
  }
}

function normalizeLabels(value: unknown): NonNullable<DatasetSrsConfig['labels']> {
  const source = isRaw(value) ? value : {}
  return {
    ...source,
    new: text(source.new) || DEFAULT_LABELS.new,
    reef: text(source.reef) || DEFAULT_LABELS.reef,
  }
}

function normalizeParameters(value: unknown, warn: Warn): number[] | undefined {
  if (value === undefined) {
    return undefined
  }
  if (!Array.isArray(value)) {
    warn(`srs.parameters must be a list of ${PARAMETER_COUNT} FSRS-7 numbers; using the defaults.`)
    return undefined
  }
  const problems = parameterProblems(value as number[])
  if (problems.length > 0) {
    warn(`srs.parameters are not valid FSRS-7 weights (${problems.join(' ')}); using the defaults.`)
    return undefined
  }
  return [...(value as number[])]
}

function normalizeSrs(value: unknown, warn: Warn): DatasetSrsConfig {
  const source = isRaw(value) ? value : {}
  const rest: Raw = { ...source }
  for (const key of ['lessonSize', 'desiredRetention', 'reefAfter', 'parameters', 'labels']) {
    delete rest[key]
  }
  const parameters = normalizeParameters(source.parameters, warn)
  return {
    ...rest,
    lessonSize: normalizeLessonSize(source.lessonSize, warn),
    desiredRetention: normalizeRetention(source.desiredRetention, warn),
    reefAfter: normalizeReefAfter(source.reefAfter, warn),
    ...(parameters ? { parameters } : {}),
    labels: normalizeLabels(source.labels),
  }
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
  if (!oneOf(mode, MODES)) {
    return skip(`'${id}' needs a mode (practice or srs).`)
  }
  const warn: Warn = message => warnings.push(`${label}: ${message}`)

  const rest: Raw = { ...raw }
  delete rest.practice
  delete rest.srs
  const glyph = isRaw(raw.display) ? text(raw.display.glyph) : ''

  const dataset = compact({
    ...rest,
    id,
    schemaVersion: normalizeSchemaVersion(raw.schemaVersion, warn),
    name,
    file,
    mode,
    unit: normalizeUnit(raw.unit),
    language: normalizeLanguage(raw.language, warn),
    version: normalizeVersion(raw.version, warn),
    description: text(raw.description) || undefined,
    display: glyph ? { glyph } : undefined,
    answer: normalizeAnswer(raw.answer, warn),
    ask: normalizeAsk(raw.ask, warn),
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
