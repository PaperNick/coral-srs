import { formatAccuracy, formatClock } from './format'
import type { SessionMinutes } from './timer'

export interface PracticeTally {
  answered: number
  correct: number
  wrong: number
  /** Answers in a row. */
  run: number
  best: number
  /** The run a miss cut short, so "I was right" can give it back. */
  runBeforeMiss: number
}

export const emptyTally: PracticeTally = {
  answered: 0,
  correct: 0,
  wrong: 0,
  run: 0,
  best: 0,
  runBeforeMiss: 0,
}

export function tallyAnswer(tally: PracticeTally, correct: boolean): PracticeTally {
  const run = correct ? tally.run + 1 : 0
  return {
    answered: tally.answered + 1,
    correct: tally.correct + (correct ? 1 : 0),
    wrong: tally.wrong + (correct ? 0 : 1),
    run,
    best: Math.max(tally.best, run),
    runBeforeMiss: correct ? tally.runBeforeMiss : tally.run,
  }
}

/** "I was right" on the card just missed: it counts as right and the run carries on. */
export function tallyOverride(tally: PracticeTally): PracticeTally {
  if (tally.wrong === 0) {
    return tally
  }
  const run = tally.runBeforeMiss + 1
  return {
    ...tally,
    correct: tally.correct + 1,
    wrong: tally.wrong - 1,
    run,
    best: Math.max(tally.best, run),
  }
}

export interface PracticeSummaryData {
  /** Set when the session timer ended the practice. */
  timeUp?: { minutes: SessionMinutes }
  answered: number
  right: number
  notYet: number
  accuracy: string
  bestRun: number
  time: string
}

export function practiceSummary(
  tally: PracticeTally,
  elapsedMs: number,
  timeUp?: { minutes: SessionMinutes }
): PracticeSummaryData {
  return {
    timeUp,
    answered: tally.answered,
    right: tally.correct,
    notYet: tally.wrong,
    accuracy: formatAccuracy(tally.correct, tally.answered),
    bestRun: tally.best,
    // A timed-out session ran the whole timer, whatever the pauses and the finished card added.
    time: formatClock(timeUp ? timeUp.minutes * 60 : elapsedMs / 1000),
  }
}
