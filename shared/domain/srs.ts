import type { DatasetSrsConfig, SrsSettings } from '../types'
import {
  DEFAULT_DESIRED_RETENTION,
  MAX_DESIRED_RETENTION,
  MIN_DESIRED_RETENTION,
} from '../fsrs7/constants'
import { DEFAULT_PARAMETERS } from '../fsrs7/defaultParameters'
import { parameterProblems } from '../fsrs7/parameters'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

/** New words per lesson when a deck does not say. */
export const DEFAULT_LESSON_SIZE = 5
export const MAX_LESSON_SIZE = 20

/**
 * From this interval on, a memory counts as mature. Anki calls a card mature at 21 days, so 60
 * keeps a word in the queue well past that while a new learner still gets a reef within months.
 */
export const DEFAULT_REEF_AFTER = 60 * DAY

export const DEFAULT_LABELS = Object.freeze({ new: 'New', reef: 'Reef words' })

type DurationUnit = 'ms' | 's' | 'm' | 'h' | 'd' | 'w'

const DURATION_UNITS: Record<DurationUnit, number> = {
  ms: 1,
  s: 1000,
  m: MINUTE,
  h: HOUR,
  d: DAY,
  w: WEEK,
}

const DURATION_PATTERN = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d|w)$/i

const FORMAT_UNITS: ReadonlyArray<readonly [DurationUnit, number]> = [
  ['w', WEEK],
  ['d', DAY],
  ['h', HOUR],
  ['m', MINUTE],
  ['s', 1000],
  ['ms', 1],
]

/** Parse a duration such as "10m", "4h", "60d" into milliseconds. */
export function parseDuration(value: unknown): number {
  const match = typeof value === 'string' ? DURATION_PATTERN.exec(value.trim()) : null
  if (!match) {
    throw new Error(`Invalid duration '${String(value)}'. Use e.g. 60m, 4h, 1d or 60d.`)
  }
  const amount = Number(match[1])
  const unit = DURATION_UNITS[match[2].toLowerCase() as DurationUnit]
  const duration = amount * unit
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Duration '${value}' must be greater than zero.`)
  }
  return Math.round(duration)
}

/** Format milliseconds using the largest whole unit that fits. */
export function formatDuration(value: number): string {
  for (const [unit, size] of FORMAT_UNITS) {
    if (value >= size && value % size === 0) {
      return `${value / size}${unit}`
    }
  }
  return `${value}ms`
}

/** Whether a retention target is one FSRS-7 accepts. */
export const isDesiredRetention = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= MIN_DESIRED_RETENTION &&
  value <= MAX_DESIRED_RETENTION

/** Trim a label, falling back when the value is absent or blank. */
function resolveLabel(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function resolveReefAfter(value: unknown): number {
  if (value === undefined) {
    return DEFAULT_REEF_AFTER
  }
  try {
    return parseDuration(value)
  } catch {
    return DEFAULT_REEF_AFTER
  }
}

function resolveLessonSize(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? Math.min(value, MAX_LESSON_SIZE)
    : DEFAULT_LESSON_SIZE
}

function resolveParameters(value: unknown): readonly number[] {
  if (!Array.isArray(value) || parameterProblems(value as number[]).length > 0) {
    return DEFAULT_PARAMETERS
  }
  return value as number[]
}

/**
 * A deck's SRS settings with every default filled in. Deck files are validated when they load, so
 * anything unusable that still arrives here quietly falls back to the default.
 */
export function resolveSrsSettings(config?: DatasetSrsConfig): SrsSettings {
  return {
    lessonSize: resolveLessonSize(config?.lessonSize),
    desiredRetention: isDesiredRetention(config?.desiredRetention)
      ? config.desiredRetention
      : DEFAULT_DESIRED_RETENTION,
    reefAfter: resolveReefAfter(config?.reefAfter),
    parameters: resolveParameters(config?.parameters),
    labels: {
      new: resolveLabel(config?.labels?.new, DEFAULT_LABELS.new),
      reef: resolveLabel(config?.labels?.reef, DEFAULT_LABELS.reef),
    },
  }
}
