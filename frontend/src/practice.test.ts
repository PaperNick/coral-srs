import { describe, expect, it } from 'vitest'
import type { Card } from '@shared/types'
import {
  arrangeSteps,
  emptyTally,
  practiceSteps,
  practiceSummary,
  stepKey,
  tallyAnswer,
  tallyOverride,
} from './practice'

describe('tallyAnswer', () => {
  it('counts a right answer and grows the run', () => {
    const tally = tallyAnswer(tallyAnswer(emptyTally, true), true)

    expect(tally).toMatchObject({ answered: 2, correct: 2, notYet: 0, run: 2, best: 2 })
  })

  it('resets the run on a miss but keeps the best', () => {
    const tally = tallyAnswer(tallyAnswer(tallyAnswer(emptyTally, true), true), false)

    expect(tally).toMatchObject({ answered: 3, correct: 2, notYet: 1, run: 0, best: 2 })
  })
})

describe('tallyOverride', () => {
  it('turns the last miss into a right answer and gives the run back', () => {
    const missed = tallyAnswer(tallyAnswer(tallyAnswer(emptyTally, true), true), false)
    const tally = tallyOverride(missed)

    expect(tally).toMatchObject({ answered: 3, correct: 3, notYet: 0, run: 3, best: 3 })
  })

  it('does nothing when there is no miss to override', () => {
    const tally = tallyAnswer(emptyTally, true)

    expect(tallyOverride(tally)).toBe(tally)
  })
})

describe('practiceSummary', () => {
  it('reads the tally as the six summary stats', () => {
    const tally = tallyAnswer(tallyAnswer(tallyAnswer(emptyTally, true), true), false)

    expect(practiceSummary(tally, 245_000)).toEqual({
      answered: 3,
      right: 2,
      notYet: 1,
      accuracy: '67%',
      bestRun: 2,
      time: '4:05',
    })
  })

  it('shows the whole timer as the time when the timer ended the session', () => {
    const summary = practiceSummary(tallyAnswer(emptyTally, true), 301_800, { minutes: 5 })

    expect(summary.time).toBe('5:00')
    expect(summary.timeUp).toEqual({ minutes: 5 })
  })
})

const card = (id: number, meanings: string[], readings: string[]): Card => ({
  id,
  type: 'character',
  level: 1,
  characters: String(id),
  readings,
  meanings,
  audio: null,
})
const both = [card(1, ['one'], ['ichi']), card(2, ['two'], ['ni']), card(3, ['three'], ['san'])]

describe('practiceSteps', () => {
  it('gives a meaning card and a reading card for each item', () => {
    const steps = practiceSteps(both, 'both')

    expect(steps.map(step => stepKey(step))).toEqual([
      '1:meaning',
      '1:reading',
      '2:meaning',
      '2:reading',
      '3:meaning',
      '3:reading',
    ])
  })

  it('keeps only the question the focus wants', () => {
    expect(practiceSteps(both, 'meaning').map(step => step.question_type)).toEqual([
      'meaning',
      'meaning',
      'meaning',
    ])
    expect(practiceSteps(both, 'reading')).toHaveLength(3)
  })

  it('skips an item that has no card for the focus, and keeps cards with nothing to type', () => {
    const mixed = [card(1, [], ['a']), card(2, ['two'], []), card(3, [], [])]

    expect(practiceSteps(mixed, 'reading').map(step => stepKey(step))).toEqual([
      '1:reading',
      '3:self-grade',
    ])
    expect(practiceSteps(mixed, 'meaning').map(step => stepKey(step))).toEqual([
      '2:meaning',
      '3:self-grade',
    ])
  })
})

describe('arrangeSteps', () => {
  it('keeps every card and never puts an item next to itself', () => {
    const steps = practiceSteps(both, 'both')
    for (let run = 0; run < 100; run++) {
      const arranged = arrangeSteps(steps)

      expect([...arranged].map(stepKey).sort()).toEqual(steps.map(stepKey).sort())
      expect(arranged.some((step, i) => i > 0 && arranged[i - 1].id === step.id)).toBe(false)
    }
  })
})
