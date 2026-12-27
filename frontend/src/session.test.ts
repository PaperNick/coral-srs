import { describe, expect, it } from 'vitest'
import {
  answerWord,
  budRow,
  expandSteps,
  lessonSegments,
  nextLessonSize,
  RETURN_GAP,
  returnMissed,
  reviewEnding,
  startWords,
  wordSegments,
  barShares,
} from './session'
import type { WordState } from './session'
import type { Card, ReviewCard } from '@shared/types'

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 1,
    type: 'vocabulary',
    level: 1,
    characters: '한',
    readings: [],
    meanings: [],
    audio: null,
    ...overrides,
  }
}

describe('expandSteps', () => {
  it('asks meaning then reading when the card has both', () => {
    const card = makeCard({ meanings: ['Korean'], readings: ['han'] })

    expect(expandSteps([card]).map(step => step.question_type)).toEqual(['meaning', 'reading'])
  })

  it('keeps the card fields on each step', () => {
    const card = makeCard({ id: 7, meanings: ['Korean'], readings: ['han'] })

    expect(expandSteps([card])).toEqual([
      { ...card, question_type: 'meaning' },
      { ...card, question_type: 'reading' },
    ])
  })

  it('falls back to reading or meaning when only one side exists', () => {
    expect(expandSteps([makeCard({ readings: ['han'] })]).map(s => s.question_type)).toEqual([
      'reading',
    ])
    expect(expandSteps([makeCard({ meanings: ['Korean'] })]).map(s => s.question_type)).toEqual([
      'meaning',
    ])
  })

  it('uses one self-grade step when the card has neither', () => {
    expect(expandSteps([makeCard()]).map(step => step.question_type)).toEqual(['self-grade'])
  })

  it('flattens steps for every item in order', () => {
    const first = makeCard({ id: 1, readings: ['a'], meanings: ['A'] })
    const second = makeCard({ id: 2, readings: [], meanings: [] })

    expect(expandSteps([first, second]).map(step => step.id)).toEqual([1, 1, 2])
  })
})

function makeReviewCard(
  id: number,
  question_type: ReviewCard['question_type'] = 'meaning'
): ReviewCard {
  return {
    ...makeCard({ id, meanings: ['m'], readings: ['r'] }),
    question_type,
    next: { 1: 600_000, 2: 86_400_000, 3: 259_200_000, 4: 864_000_000 },
  }
}

describe('startWords and answerWord', () => {
  it('starts every word in the queue as not asked yet', () => {
    const words = startWords([makeReviewCard(1), makeReviewCard(2), makeReviewCard(1, 'reading')])

    expect([...words]).toEqual([
      [1, 'todo'],
      [2, 'todo'],
    ])
  })

  it('records a recall or a miss without touching the original', () => {
    const before = startWords([makeReviewCard(1), makeReviewCard(2)])
    const after = answerWord(answerWord(before, 1, true), 2, false)

    expect(after.get(1)).toBe('up')
    expect(after.get(2)).toBe('miss')
    expect(before.get(1)).toBe('todo')
  })

  it('counts a word once, by its first answer', () => {
    const missed = answerWord(startWords([makeReviewCard(1)]), 1, false)

    expect(answerWord(missed, 1, true).get(1)).toBe('miss')
    expect(answerWord(answerWord(startWords([makeReviewCard(2)]), 2, true), 2, false).get(2)).toBe(
      'up'
    )
  })
})

describe('returnMissed', () => {
  const queue = (count: number) => Array.from({ length: count }, (_, i) => makeReviewCard(i + 1))

  it('puts the missed card back after a few others, never straight away', () => {
    const cards = queue(10)
    const next = returnMissed(cards, 2, cards[2])

    expect(next).toHaveLength(11)
    expect(next[3]).toBe(cards[3])
    expect(next[2 + 1 + RETURN_GAP]).toBe(cards[2])
  })

  it('goes at the end when fewer cards are left than the gap', () => {
    const cards = queue(4)
    const next = returnMissed(cards, 2, cards[2])

    expect(next.map(card => card.id)).toEqual([1, 2, 3, 4, 3])
  })

  it('goes at the end when the missed card was the last one', () => {
    const cards = queue(3)

    expect(returnMissed(cards, 2, cards[2]).map(card => card.id)).toEqual([1, 2, 3, 3])
  })

  it('does not change the queue it was given', () => {
    const cards = queue(5)
    returnMissed(cards, 0, cards[0])

    expect(cards).toHaveLength(5)
  })

  it('carries the new previews with the returned card', () => {
    const cards = queue(8)
    const fresh = { ...cards[0], next: { 1: 1, 2: 2, 3: 3, 4: 4 } as const }

    expect(returnMissed(cards, 0, fresh)[1 + RETURN_GAP].next).toEqual(fresh.next)
  })
})

describe('wordSegments', () => {
  it('sorts recalled, then missed, then not asked yet', () => {
    const words = new Map<number, WordState>([
      [1, 'todo'],
      [2, 'miss'],
      [3, 'up'],
      [4, 'todo'],
    ])

    expect(wordSegments(words, undefined).map(segment => segment.state)).toEqual([
      'up',
      'miss',
      'todo',
      'todo',
    ])
  })

  it('marks the first segment in the current word state as now', () => {
    const words = new Map<number, WordState>([
      [1, 'todo'],
      [2, 'todo'],
      [3, 'up'],
    ])

    expect(wordSegments(words, 2).map(segment => segment.now)).toEqual([false, true, false])
  })

  it('marks nothing when the current word is unknown', () => {
    expect(wordSegments(new Map([[1, 'todo' as const]]), 9).some(segment => segment.now)).toBe(
      false
    )
  })
})

describe('lessonSegments', () => {
  const steps = expandSteps([
    makeCard({ id: 1, meanings: ['A'], readings: ['a'] }),
    makeCard({ id: 2, meanings: ['B'], readings: ['b'] }),
    makeCard({ id: 3 }),
  ])

  it('starts with every word untouched and marks the first as now', () => {
    expect(lessonSegments(steps, 0, false)).toEqual([
      { state: 'todo', now: true },
      { state: 'todo', now: false },
      { state: 'todo', now: false },
    ])
  })

  it('shows a word half done once its first step is revealed', () => {
    expect(lessonSegments(steps, 0, true)[0]).toEqual({ state: 'half', now: true })
  })

  it('moves a word up after both steps and the next word becomes now', () => {
    expect(lessonSegments(steps, 2, false).map(segment => segment.state)).toEqual([
      'up',
      'todo',
      'todo',
    ])
    expect(lessonSegments(steps, 2, false)[1].now).toBe(true)
  })

  it('counts a one-step word as up as soon as it is revealed', () => {
    expect(lessonSegments(steps, 4, true)[2]).toEqual({ state: 'up', now: true })
  })
})

describe('nextLessonSize', () => {
  it('caps the deck lesson size at the number of new words', () => {
    expect(nextLessonSize({ new: 8, srs: { lessonSize: 5 } })).toBe(5)
    expect(nextLessonSize({ new: 2, srs: { lessonSize: 5 } })).toBe(2)
  })

  it('uses the default lesson size and treats a missing new count as zero', () => {
    expect(nextLessonSize({ new: 12 })).toBe(5)
    expect(nextLessonSize({})).toBe(0)
  })
})

describe('reviewEnding', () => {
  it('is perfect when every reviewed word got stronger', () => {
    expect(reviewEnding(6, 6)).toBe('perfect')
    expect(reviewEnding(1, 1)).toBe('perfect')
  })

  it('is some when part of the words got stronger', () => {
    expect(reviewEnding(6, 5)).toBe('some')
  })

  it('is none when no word got stronger, including nothing reviewed', () => {
    expect(reviewEnding(6, 0)).toBe('none')
    expect(reviewEnding(0, 0)).toBe('none')
  })
})

describe('budRow', () => {
  it('draws one bud per word for a small review', () => {
    expect(budRow(3, 5)).toEqual({ grown: 3, total: 5 })
    expect(budRow(0, 8)).toEqual({ grown: 0, total: 8 })
    expect(budRow(0, 0)).toEqual({ grown: 0, total: 0 })
  })

  it('shows the same share of a capped row for a big review', () => {
    expect(budRow(30, 60)).toEqual({ grown: 4, total: 8 })
    expect(budRow(60, 60)).toEqual({ grown: 8, total: 8 })
    expect(budRow(470_000, 940_000)).toEqual({ grown: 4, total: 8 })
  })

  it('never fills every bud unless every word got stronger, nor none when some did', () => {
    expect(budRow(59, 60)).toEqual({ grown: 7, total: 8 })
    expect(budRow(1, 60)).toEqual({ grown: 1, total: 8 })
  })
})

describe('barShares', () => {
  it('counts a half-answered word as half, and misses on their own', () => {
    const states = ['up', 'half', 'miss', 'todo'] as const
    expect(barShares(states.map(state => ({ state })))).toEqual({ passed: 0.375, missed: 0.25 })
  })

  it('is empty with no words', () => {
    expect(barShares([])).toEqual({ passed: 0, missed: 0 })
  })
})
