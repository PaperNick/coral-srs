import { describe, expect, it } from 'vitest'
import {
  budRow,
  buildProgress,
  expandSteps,
  isPassed,
  lessonSegments,
  recordAnswer,
  requiredTypes,
  reviewEnding,
  wordPips,
  wordSegments,
  wordState,
} from './session'
import type { ItemProgress } from './session'
import type { Card } from '@shared/types'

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

describe('requiredTypes', () => {
  it('requires both reading and meaning when both exist', () => {
    expect(requiredTypes(makeCard({ readings: ['han'], meanings: ['Korean'] }))).toEqual([
      'reading',
      'meaning',
    ])
  })

  it('requires only the side that exists', () => {
    expect(requiredTypes(makeCard({ readings: ['han'] }))).toEqual(['reading'])
    expect(requiredTypes(makeCard({ meanings: ['Korean'] }))).toEqual(['meaning'])
  })

  it('requires a self-grade step when the card has neither', () => {
    expect(requiredTypes(makeCard())).toEqual(['self-grade'])
  })
})

describe('buildProgress', () => {
  it('creates one entry per item with its required types', () => {
    const readingOnly = makeCard({ id: 1, readings: ['han'] })
    const both = makeCard({ id: 2, readings: ['han'], meanings: ['Korean'] })

    const progress = buildProgress(expandSteps([readingOnly, both]))

    expect(progress.size).toBe(2)
    expect(progress.get(1)?.required).toEqual(new Set(['reading']))
    expect(progress.get(2)?.required).toEqual(new Set(['reading', 'meaning']))
  })

  it('starts items unanswered and unfailed', () => {
    const progress = buildProgress(expandSteps([makeCard({ id: 1, readings: ['han'] })]))

    expect(progress.get(1)).toEqual({
      required: new Set(['reading']),
      correct: new Set(),
      failed: false,
    })
  })

  it('ignores duplicate steps for the same item', () => {
    const card = makeCard({ id: 1, readings: ['han'], meanings: ['Korean'] })

    expect(buildProgress(expandSteps([card])).size).toBe(1)
  })
})

function makeProgress(overrides: Partial<ItemProgress> = {}): ItemProgress {
  return {
    required: new Set(['meaning', 'reading']),
    correct: new Set(),
    failed: false,
    ...overrides,
  }
}

describe('recordAnswer', () => {
  it('adds a right answer without touching the original', () => {
    const before = makeProgress()
    const after = recordAnswer(before, 'meaning', true)

    expect(after.correct).toEqual(new Set(['meaning']))
    expect(before.correct.size).toBe(0)
  })

  it('marks a miss as failed and keeps what was right', () => {
    const after = recordAnswer(makeProgress({ correct: new Set(['meaning']) }), 'reading', false)

    expect(after.failed).toBe(true)
    expect(after.correct).toEqual(new Set(['meaning']))
  })
})

describe('isPassed and wordState', () => {
  it('moves up only when every required question is right', () => {
    expect(isPassed(makeProgress({ correct: new Set(['meaning']) }))).toBe(false)
    expect(isPassed(makeProgress({ correct: new Set(['meaning', 'reading']) }))).toBe(true)
  })

  it('never passes after a miss', () => {
    const progress = makeProgress({ correct: new Set(['meaning', 'reading']), failed: true })

    expect(isPassed(progress)).toBe(false)
    expect(wordState(progress)).toBe('miss')
  })

  it('tells untouched, half done and moved up apart', () => {
    expect(wordState(makeProgress())).toBe('todo')
    expect(wordState(makeProgress({ correct: new Set(['reading']) }))).toBe('half')
    expect(wordState(makeProgress({ correct: new Set(['meaning', 'reading']) }))).toBe('up')
  })

  it('counts a single-question word as moved up after one right answer', () => {
    const progress = makeProgress({ required: new Set(['self-grade']) })

    expect(wordState(recordAnswer(progress, 'self-grade', true))).toBe('up')
  })
})

describe('wordSegments', () => {
  it('sorts moved up, then missed, then half, then untouched', () => {
    const progress = new Map<number, ItemProgress>([
      [1, makeProgress()],
      [2, makeProgress({ correct: new Set(['meaning']) })],
      [3, makeProgress({ failed: true })],
      [4, makeProgress({ correct: new Set(['meaning', 'reading']) })],
    ])

    expect(wordSegments(progress, undefined).map(segment => segment.state)).toEqual([
      'up',
      'miss',
      'half',
      'todo',
    ])
  })

  it('marks the first segment in the current word state as now', () => {
    const progress = new Map<number, ItemProgress>([
      [1, makeProgress()],
      [2, makeProgress()],
      [3, makeProgress({ correct: new Set(['meaning', 'reading']) })],
    ])

    expect(wordSegments(progress, 2).map(segment => segment.now)).toEqual([false, true, false])
  })

  it('marks nothing when the current word is unknown', () => {
    const progress = new Map([[1, makeProgress()]])

    expect(wordSegments(progress, 9).some(segment => segment.now)).toBe(false)
  })
})

describe('wordPips', () => {
  it('shows the current question as now and the other by what is done', () => {
    const progress = makeProgress({ correct: new Set(['meaning']) })

    expect(wordPips(progress, 'reading')).toEqual({ meaning: 'done', reading: 'now' })
    expect(wordPips(makeProgress(), 'meaning')).toEqual({ meaning: 'now', reading: 'todo' })
  })

  it('has no pips for a word asked only one way', () => {
    expect(wordPips(makeProgress({ required: new Set(['reading']) }), 'reading')).toBeNull()
    expect(wordPips(undefined, 'reading')).toBeNull()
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

describe('reviewEnding', () => {
  it('is perfect when every reviewed word moved up', () => {
    expect(reviewEnding(6, 6)).toBe('perfect')
    expect(reviewEnding(1, 1)).toBe('perfect')
  })

  it('is some when part of the words moved up', () => {
    expect(reviewEnding(6, 5)).toBe('some')
  })

  it('is none when no word moved up, including nothing reviewed', () => {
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

  it('never fills every bud unless every word moved up, nor none when some did', () => {
    expect(budRow(59, 60)).toEqual({ grown: 7, total: 8 })
    expect(budRow(1, 60)).toEqual({ grown: 1, total: 8 })
  })
})
