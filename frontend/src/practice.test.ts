import { describe, expect, it } from 'vitest'
import { emptyTally, practiceSummary, tallyAnswer, tallyOverride } from './practice'

describe('tallyAnswer', () => {
  it('counts a right answer and grows the run', () => {
    const tally = tallyAnswer(tallyAnswer(emptyTally, true), true)

    expect(tally).toMatchObject({ answered: 2, correct: 2, wrong: 0, run: 2, best: 2 })
  })

  it('resets the run on a miss but keeps the best', () => {
    const tally = tallyAnswer(tallyAnswer(tallyAnswer(emptyTally, true), true), false)

    expect(tally).toMatchObject({ answered: 3, correct: 2, wrong: 1, run: 0, best: 2 })
  })
})

describe('tallyOverride', () => {
  it('turns the last miss into a right answer and gives the run back', () => {
    const missed = tallyAnswer(tallyAnswer(tallyAnswer(emptyTally, true), true), false)
    const tally = tallyOverride(missed)

    expect(tally).toMatchObject({ answered: 3, correct: 3, wrong: 0, run: 3, best: 3 })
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
