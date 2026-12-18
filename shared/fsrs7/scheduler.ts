import {
  DAY_MS,
  DEFAULT_DESIRED_RETENTION,
  DEFAULT_MAX_INTERVAL_DAYS,
  DEFAULT_MIN_INTERVAL_MS,
  MAX_DESIRED_RETENTION,
  MIN_DESIRED_RETENTION,
} from './constants'
import { initialDifficulty, nextDifficulty } from './difficulty'
import { recallAfter } from './forgetting'
import type { Recall } from './forgetting'
import { daysUntilRecall } from './interval'
import { clamp } from './numeric'
import { DEFAULT_PARAMETERS } from './defaultParameters'
import { parameterProblems, toWeights } from './parameters'
import type { Weights } from './parameters'
import { capShortAfterLapse, initialStability, nextStability } from './stability'
import { Rating } from './types'
import type { Card, MemoryState, ReviewedCard, ReviewOutcome } from './types'

/** Options for `createScheduler`; defaults to the published parameters and 90% retention. */
export interface SchedulerConfig {
  readonly parameters?: readonly number[]
  readonly desiredRetention?: number
  readonly maxIntervalDays?: number
  readonly minIntervalMs?: number
}

/**
 * A configured FSRS-7 scheduler; every method is pure and takes `now` in epoch milliseconds.
 * `preview` returns the outcome of every rating without changing the card.
 */
export interface Scheduler {
  readonly desiredRetention: number
  review(card: Card, rating: Rating, now: number): ReviewOutcome
  preview(card: Card, now: number): Readonly<Record<Rating, ReviewOutcome>>
  retrievability(card: Card, now: number): number | null
}

interface Limits {
  readonly desiredRetention: number
  readonly maxIntervalDays: number
  readonly minIntervalMs: number
}

function limitsOf(config: SchedulerConfig): Limits {
  return {
    desiredRetention: config.desiredRetention ?? DEFAULT_DESIRED_RETENTION,
    maxIntervalDays: config.maxIntervalDays ?? DEFAULT_MAX_INTERVAL_DAYS,
    minIntervalMs: config.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS,
  }
}

function limitProblems(limits: Limits): string[] {
  const problems: string[] = []
  if (
    !Number.isFinite(limits.desiredRetention) ||
    limits.desiredRetention < MIN_DESIRED_RETENTION ||
    limits.desiredRetention > MAX_DESIRED_RETENTION
  ) {
    problems.push(
      `desiredRetention must be between ${MIN_DESIRED_RETENTION} and ${MAX_DESIRED_RETENTION}, got ${limits.desiredRetention}.`
    )
  }

  const maxValid = Number.isFinite(limits.maxIntervalDays) && limits.maxIntervalDays > 0
  if (!maxValid) {
    problems.push(`maxIntervalDays must be a positive number, got ${limits.maxIntervalDays}.`)
  }

  const longestMs = (maxValid ? limits.maxIntervalDays : DEFAULT_MAX_INTERVAL_DAYS) * DAY_MS
  if (
    !Number.isFinite(limits.minIntervalMs) ||
    limits.minIntervalMs < 0 ||
    limits.minIntervalMs > longestMs
  ) {
    problems.push(
      `minIntervalMs must be between 0 and the longest interval, got ${limits.minIntervalMs}.`
    )
  }
  return problems
}

function resolveConfig(config: SchedulerConfig): { weights: Weights; limits: Limits } {
  const parameters = config.parameters ?? DEFAULT_PARAMETERS
  const limits = limitsOf(config)
  const problems = [...parameterProblems(parameters), ...limitProblems(limits)]
  if (problems.length > 0) {
    throw new RangeError(`Invalid FSRS-7 configuration: ${problems.join(' ')}`)
  }
  return { weights: toWeights(parameters), limits }
}

interface MemoryStep {
  readonly memory: MemoryState
  readonly recall: Recall | null
}

function memoryAfterReview(
  card: Card,
  rating: Rating,
  elapsedDays: number,
  w: Weights
): MemoryStep {
  if (card.kind === 'new') {
    const stability = initialStability(rating, w)
    return {
      recall: null,
      memory: {
        stabilityLong: stability.long,
        stabilityShort: stability.short,
        difficulty: initialDifficulty(rating, w.difficulty),
      },
    }
  }

  const recall = recallAfter(card, elapsedDays, w.curve)
  const stabilityLong = nextStability(
    card.stabilityLong,
    card.difficulty,
    recall.mixed,
    rating,
    w.stabilityLong
  )
  const stabilityShort = nextStability(
    card.stabilityShort,
    card.difficulty,
    recall.short,
    rating,
    w.stabilityShort
  )
  return {
    recall,
    memory: {
      stabilityLong,
      stabilityShort:
        rating === Rating.NotYet
          ? capShortAfterLapse(stabilityShort, stabilityLong)
          : stabilityShort,
      difficulty: nextDifficulty(card.difficulty, rating, recall.mixed, w.difficulty),
    },
  }
}

/** Build a scheduler whose results depend only on its arguments and the caller's `now`. */
export function createScheduler(config: SchedulerConfig = {}): Scheduler {
  const { weights, limits } = resolveConfig(config)

  const elapsedDaysSince = (card: Card, now: number): number =>
    card.kind === 'new' ? 0 : Math.max(0, (now - card.reviewedAt) / DAY_MS)

  const intervalMsFor = (memory: MemoryState): number => {
    const days = daysUntilRecall(
      memory,
      limits.desiredRetention,
      weights.curve,
      limits.maxIntervalDays
    )
    return clamp(Math.round(days * DAY_MS), limits.minIntervalMs, limits.maxIntervalDays * DAY_MS)
  }

  const retrievability: Scheduler['retrievability'] = (card, now) =>
    card.kind === 'new' ? null : recallAfter(card, elapsedDaysSince(card, now), weights.curve).mixed

  const review: Scheduler['review'] = (card, rating, now) => {
    const elapsedDays = elapsedDaysSince(card, now)
    const { memory, recall } = memoryAfterReview(card, rating, elapsedDays, weights)
    const intervalMs = intervalMsFor(memory)

    const reviewed: ReviewedCard = {
      kind: 'review',
      ...memory,
      reviewedAt: now,
      dueAt: now + intervalMs,
      reps: card.kind === 'new' ? 1 : card.reps + 1,
      lapses: card.kind === 'new' ? 0 : card.lapses + (rating === Rating.NotYet ? 1 : 0),
    }
    return {
      rating,
      card: reviewed,
      intervalMs,
      elapsedDays,
      retrievability: recall?.mixed ?? null,
    }
  }

  const preview: Scheduler['preview'] = (card, now) => ({
    [Rating.NotYet]: review(card, Rating.NotYet, now),
    [Rating.Hard]: review(card, Rating.Hard, now),
    [Rating.GotIt]: review(card, Rating.GotIt, now),
    [Rating.Easy]: review(card, Rating.Easy, now),
  })

  return {
    desiredRetention: limits.desiredRetention,
    review,
    preview,
    retrievability,
  }
}
