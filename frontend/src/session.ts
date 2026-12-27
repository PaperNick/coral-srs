import { DEFAULT_LESSON_SIZE } from '@shared/domain'
import type { Card, DatasetSummary, LessonStep, ReviewCard } from '@shared/types'

/** Meaning and reading steps, or one self-grade step if the item has neither. */
export function expandSteps(items: Card[]): LessonStep[] {
  return items.flatMap(item => {
    const steps: LessonStep[] = []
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

/** Where a word stands in a review: not asked yet, recalled, or missed. */
export type WordState = 'todo' | 'up' | 'miss'

/** How many other cards are asked before a missed memory comes back. */
export const RETURN_GAP = 4

/** How long the last rated check-your-self card waits before the review finishes by itself. */
export const AUTO_FINISH_MS = 5000

/** Every word in the queue, not asked yet. */
export function startWords(queue: readonly ReviewCard[]): Map<number, WordState> {
  return new Map(queue.map(card => [card.id, 'todo' as const]))
}

/** A word counts once, by its first answer: a miss that is answered right on its return stays a miss. */
export function answerWord(
  words: ReadonlyMap<number, WordState>,
  itemId: number,
  recalled: boolean
): Map<number, WordState> {
  const next = new Map(words)
  if (next.get(itemId) === 'todo') {
    next.set(itemId, recalled ? 'up' : 'miss')
  }
  return next
}

/**
 * Put a missed memory back in the queue, after a few other cards and never straight away, so its
 * answer is no longer on screen. With fewer cards left it goes at the end. `index` is the card
 * just answered; `card` carries the new previews, since its memory has just changed.
 */
export function returnMissed(
  queue: readonly ReviewCard[],
  index: number,
  card: ReviewCard
): ReviewCard[] {
  const at = Math.min(index + 1 + RETURN_GAP, queue.length)
  return [...queue.slice(0, at), card, ...queue.slice(at)]
}

/** A card's pip: the question it shows is `now`, answered ones are `done`. */
export type PipView = 'todo' | 'now' | 'done'

const SEGMENT_ORDER: WordState[] = ['up', 'miss', 'todo']

/**
 * The word on screen is marked `now`; the other segments are sorted by state.
 */
export interface WordSegment {
  state: 'todo' | 'half' | 'up' | 'miss'
  now: boolean
}

/** One segment per word, sorted by state so shuffled questions never make the bar jump. */
export function wordSegments(
  words: ReadonlyMap<number, WordState>,
  currentId: number | undefined
): WordSegment[] {
  const states = [...words.values()]
  states.sort((a, b) => SEGMENT_ORDER.indexOf(a) - SEGMENT_ORDER.indexOf(b))
  const currentState = currentId === undefined ? undefined : words.get(currentId)
  const nowIndex = currentState ? states.indexOf(currentState) : -1
  return states.map((state, index) => ({ state, now: index === nowIndex }))
}

/** The lesson bar: one segment per word, filling left to right as its steps are shown. */
export function lessonSegments(
  steps: LessonStep[],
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

/** How much of a session's bar is passed and missed, 0 to 1; a half-answered word counts half. */
export function barShares(segments: ReadonlyArray<{ state: WordSegment['state'] }>): {
  passed: number
  missed: number
} {
  if (segments.length === 0) {
    return { passed: 0, missed: 0 }
  }

  let passed = 0
  let missed = 0
  for (const { state } of segments) {
    if (state === 'up') {
      passed += 1
    } else if (state === 'half') {
      passed += 0.5
    } else if (state === 'miss') {
      missed += 1
    }
  }
  return {
    passed: passed / segments.length,
    missed: missed / segments.length,
  }
}

/** The most buds the summary draws; a bigger review shows its share of them. */
export const MAX_BUDS = 8

/**
 * The bud row for a review: one bud per word up to `MAX_BUDS`, then the same share of them.
 * It never shows every bud grown unless every word got stronger, nor none grown when some did.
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

/** How a review went, from the words reviewed and the words that got stronger. */
export function reviewEnding(reviewed: number, grew: number): ReviewEnding {
  if (grew === 0) {
    return 'none'
  }
  return grew === reviewed ? 'perfect' : 'some'
}

/** How many words the deck's next lesson teaches; 0 when none are new. */
export function nextLessonSize(deck: Pick<DatasetSummary, 'new' | 'srs'>): number {
  return Math.min(deck.srs?.lessonSize ?? DEFAULT_LESSON_SIZE, deck.new ?? 0)
}
