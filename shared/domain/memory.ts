import type { Card as FsrsCard, ReviewedCard } from '../fsrs7'
import { DAY_MS, NEW_CARD, Rating } from '../fsrs7'
import type { StoredFacet } from '../storage/types'
import type { DatasetConfig, MemoryBand, MemoryCounts, MemoryInfo, QuestionType } from '../types'
import { askedKinds } from './focus'

/**
 * A word's memories. Meaning and reading are separate memories, each scheduled on its own, and a
 * word with nothing to type is one memory checked by the person. Everything here is pure.
 */

/** Which memories a word has: what the deck asks, where the word has something to ask about. */
export function facetKinds(
  item: { meanings: readonly string[]; readings: readonly string[] },
  ask: DatasetConfig['ask']
): QuestionType[] {
  const kinds = askedKinds(ask).filter(kind =>
    kind === 'meaning' ? item.meanings.length > 0 : item.readings.length > 0
  )
  return kinds.length > 0 ? kinds : ['self-grade']
}

/** A memory that has not been reviewed yet; it is due at once. */
export function newFacet(
  item: { id: number; dataset: string },
  kind: QuestionType,
  dueAt: number
): StoredFacet {
  return {
    item_id: item.id,
    dataset: item.dataset,
    kind,
    due_at: dueAt,
    reviewed_at: null,
    stability_long: null,
    stability_short: null,
    difficulty: null,
    reps: 0,
    lapses: 0,
  }
}

/** The scheduler's view of a stored memory. */
export function facetCard(facet: StoredFacet): FsrsCard {
  if (
    facet.reviewed_at === null ||
    facet.stability_long === null ||
    facet.stability_short === null ||
    facet.difficulty === null
  ) {
    return NEW_CARD
  }
  return {
    kind: 'review',
    stabilityLong: facet.stability_long,
    stabilityShort: facet.stability_short,
    difficulty: facet.difficulty,
    reviewedAt: facet.reviewed_at,
    dueAt: facet.due_at,
    reps: facet.reps,
    lapses: facet.lapses,
  }
}

/** A stored memory after the scheduler has reviewed it. */
export function facetAfter(facet: StoredFacet, card: ReviewedCard): StoredFacet {
  return {
    ...facet,
    due_at: card.dueAt,
    reviewed_at: card.reviewedAt,
    stability_long: card.stabilityLong,
    stability_short: card.stabilityShort,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
  }
}

/** The interval the scheduler chose at the last review, or null for a memory never reviewed. */
export function facetInterval(facet: StoredFacet): number | null {
  return facet.reviewed_at === null ? null : facet.due_at - facet.reviewed_at
}

/** A word is a reef word when every memory it has was last scheduled at least `reefAfter` ahead. */
export function isReefWord(facets: readonly StoredFacet[], reefAfter: number): boolean {
  return (
    facets.length > 0 &&
    facets.every(facet => {
      const interval = facetInterval(facet)
      return interval !== null && interval >= reefAfter
    })
  )
}

/** Where a memory is in the queue; a never-reviewed one is the weakest there is. */
const strength = (facet: StoredFacet): number => facet.stability_long ?? -1

const KIND_ORDER: readonly QuestionType[] = ['meaning', 'reading', 'self-grade']

/**
 * The memories to ask now: the due ones, oldest first. When both memories of one word are due, only
 * the weaker is asked, because the first answer's details would give the second away; the other
 * waits for a later session.
 */
export function dueQueue(facets: readonly StoredFacet[], now: number): StoredFacet[] {
  const weakest = new Map<number, StoredFacet>()
  for (const facet of facets) {
    if (facet.due_at > now) {
      continue
    }
    const current = weakest.get(facet.item_id)
    if (
      !current ||
      strength(facet) < strength(current) ||
      (strength(facet) === strength(current) &&
        KIND_ORDER.indexOf(facet.kind) < KIND_ORDER.indexOf(current.kind))
    ) {
      weakest.set(facet.item_id, facet)
    }
  }
  return [...weakest.values()].sort(
    (a, b) =>
      a.due_at - b.due_at ||
      a.item_id - b.item_id ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
  )
}

/** Group memories by the word they belong to. */
export function groupByItem(facets: readonly StoredFacet[]): Map<number, StoredFacet[]> {
  const groups = new Map<number, StoredFacet[]>()
  for (const facet of facets) {
    const group = groups.get(facet.item_id)
    if (group) {
      group.push(facet)
    } else {
      groups.set(facet.item_id, [facet])
    }
  }
  return groups
}

export interface MemorySummary {
  memory: MemoryCounts
  due: number
  dueTomorrow: number
}

/** Count learning words by their weakest memory's band and how many are due now or within a day. */
export function summarizeMemory(facets: readonly StoredFacet[], now: number): MemorySummary {
  const memory = emptyBands()
  let due = 0
  let dueTomorrow = 0
  for (const wordFacets of groupByItem(facets).values()) {
    memory[memoryBand(wordFacets)] += 1
    if (wordFacets.some(facet => facet.due_at <= now)) {
      due += 1
    } else if (wordFacets.some(facet => facet.due_at <= now + DAY_MS)) {
      dueTomorrow += 1
    }
  }
  return { memory, due, dueTomorrow }
}

/** Where one memory stands, for a word's details. */
export function memoryInfo(facet: StoredFacet): MemoryInfo {
  return {
    kind: facet.kind,
    intervalMs: facetInterval(facet),
    reviewedAt: facet.reviewed_at,
    reps: facet.reps,
    lapses: facet.lapses,
  }
}

/**
 * Where a learning word sits by its weakest memory, so it is only Strong when both memories are.
 * Fresh is under a day, Growing under a week, Strong under 30 days, Rooted from there to the reef.
 */
export const MEMORY_BANDS: readonly MemoryBand[] = ['fresh', 'growing', 'strong', 'rooted']

export const BAND_EDGES: ReadonlyArray<readonly [Exclude<MemoryBand, 'rooted'>, number]> = [
  ['fresh', 1 * DAY_MS],
  ['growing', 7 * DAY_MS],
  ['strong', 30 * DAY_MS],
]

export function memoryBand(facets: readonly StoredFacet[]): MemoryBand {
  const weakest = Math.min(...facets.map(facet => facetInterval(facet) ?? 0))
  return BAND_EDGES.find(([, edge]) => weakest < edge)?.[0] ?? 'rooted'
}

export function emptyBands(): MemoryCounts {
  return { fresh: 0, growing: 0, strong: 0, rooted: 0 }
}

/** What a typed answer sends to the scheduler: it can only say right or not yet. */
export const ratingForTyped = (correct: boolean): Rating => (correct ? Rating.GotIt : Rating.NotYet)

/** Only Not yet is a miss; Hard, Got it and Easy are all a recall. */
export const isRecalled = (rating: Rating): boolean => rating !== Rating.NotYet

/** The three retention choices the learner sees; the value is the desired retention. */
export const RETENTION_CHOICES = [
  { id: 'relaxed', label: 'Relaxed', value: 0.8 },
  { id: 'balanced', label: 'Balanced', value: 0.9 },
  { id: 'thorough', label: 'Thorough', value: 0.95 },
] as const

/** The retention choice closest to a deck's exact target. */
export function nearestRetentionChoice(retention: number) {
  return RETENTION_CHOICES.reduce((best, choice) =>
    Math.abs(choice.value - retention) < Math.abs(best.value - retention) ? choice : best
  )
}
