import type { Card, QuestionType, ReviewCard } from '@shared/types'

/** Required question types, the ones answered correctly, and any miss. */
export interface ItemProgress {
  required: Set<QuestionType>
  correct: Set<QuestionType>
  failed: boolean
}

/** Meaning and reading steps, or one self-grade step if the item has neither. */
export function expandSteps(items: Card[]): ReviewCard[] {
  return items.flatMap(item => {
    const steps: ReviewCard[] = []
    if (item.meanings.length) {
      steps.push({ ...item, question_type: 'meaning' })
    }
    if (item.readings.length) {
      steps.push({ ...item, question_type: 'reading' })
    }
    if (steps.length === 0) {
      steps.push({ ...item, question_type: 'self-grade' })
    }
    return steps
  })
}

/** Question types needed to pass an item. */
export function requiredTypes(item: Card): QuestionType[] {
  const types: QuestionType[] = []
  if (item.readings.length) {
    types.push('reading')
  }
  if (item.meanings.length) {
    types.push('meaning')
  }
  if (types.length === 0) {
    types.push('self-grade')
  }
  return types
}

/** Build the per-item progress map for a review queue. */
export function buildProgress(steps: ReviewCard[]): Map<number, ItemProgress> {
  const progress = new Map<number, ItemProgress>()
  for (const step of steps) {
    if (progress.has(step.id)) {
      continue
    }
    progress.set(step.id, {
      required: new Set(requiredTypes(step)),
      correct: new Set(),
      failed: false,
    })
  }
  return progress
}

/** Where a word stands in the session: untouched, one question right, moved up, or missed. */
export type WordState = 'todo' | 'half' | 'up' | 'miss'

/** Return the progress after one answer. A miss sticks: the word drops a step even if later answered right. */
export function recordAnswer(
  progress: ItemProgress,
  type: QuestionType,
  correct: boolean
): ItemProgress {
  if (!correct) {
    return { ...progress, failed: true }
  }
  return { ...progress, correct: new Set(progress.correct).add(type) }
}

/** A word moves up only when every required question is right and it never missed. */
export function isPassed(progress: ItemProgress): boolean {
  return !progress.failed && progress.correct.size === progress.required.size
}

export function wordState(progress: ItemProgress): WordState {
  if (progress.failed) {
    return 'miss'
  }
  if (isPassed(progress)) {
    return 'up'
  }
  return progress.correct.size > 0 ? 'half' : 'todo'
}

const SEGMENT_ORDER: WordState[] = ['up', 'miss', 'half', 'todo']

/**
 * The word on screen is marked `now`; the other segments are sorted by state.
 */
export interface WordSegment {
  state: WordState
  now: boolean
}

/** One segment per word, sorted by state so shuffled questions never make the bar jump. */
export function wordSegments(
  progress: Map<number, ItemProgress>,
  currentId: number | undefined
): WordSegment[] {
  const states = [...progress.values()].map(wordState)
  states.sort((a, b) => SEGMENT_ORDER.indexOf(a) - SEGMENT_ORDER.indexOf(b))
  const currentState = currentId === undefined ? undefined : progress.get(currentId)
  const nowIndex = currentState ? states.indexOf(wordState(currentState)) : -1
  return states.map((state, index) => ({ state, now: index === nowIndex }))
}

export type PipView = 'todo' | 'now' | 'done'

/** The word's two questions as pips. Only words asked both ways have them. */
export function wordPips(
  progress: ItemProgress | undefined,
  current: QuestionType
): { meaning: PipView; reading: PipView } | null {
  if (!progress || !progress.required.has('meaning') || !progress.required.has('reading')) {
    return null
  }
  const pip = (type: 'meaning' | 'reading'): PipView => {
    if (type === current) {
      return 'now'
    }
    return progress.correct.has(type) ? 'done' : 'todo'
  }
  return { meaning: pip('meaning'), reading: pip('reading') }
}

/** The lesson bar: one segment per word, filling left to right as its steps are shown. */
export function lessonSegments(
  steps: ReviewCard[],
  index: number,
  revealed: boolean
): WordSegment[] {
  const words = new Map<number, { total: number; seen: number }>()
  steps.forEach((step, position) => {
    const word = words.get(step.id) ?? { total: 0, seen: 0 }
    word.total += 1
    if (position < index || (position === index && revealed)) {
      word.seen += 1
    }
    words.set(step.id, word)
  })
  const currentId = steps[index]?.id
  return [...words].map(([id, { total, seen }]) => ({
    state: seen === 0 ? 'todo' : seen < total ? 'half' : 'up',
    now: id === currentId,
  }))
}

/** The most buds the summary draws; a bigger review shows its share of them. */
export const MAX_BUDS = 8

/**
 * The bud row for a review: one bud per word up to `MAX_BUDS`, then the same share of them.
 * It never shows every bud grown unless every word moved up, nor none grown when some did.
 */
export function budRow(grown: number, total: number): { grown: number; total: number } {
  if (total <= 0) {
    return { grown: 0, total: 0 }
  }
  if (total <= MAX_BUDS) {
    return { grown, total }
  }
  if (grown >= total) {
    return { grown: MAX_BUDS, total: MAX_BUDS }
  }
  if (grown <= 0) {
    return { grown: 0, total: MAX_BUDS }
  }
  const share = Math.round((grown / total) * MAX_BUDS)
  return { grown: Math.min(MAX_BUDS - 1, Math.max(1, share)), total: MAX_BUDS }
}

export type ReviewEnding = 'perfect' | 'some' | 'none'

/** How a review went, from the words reviewed and the words that moved up. */
export function reviewEnding(reviewed: number, movedUp: number): ReviewEnding {
  if (movedUp === 0) {
    return 'none'
  }
  return movedUp === reviewed ? 'perfect' : 'some'
}
