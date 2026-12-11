import { formatAccuracy, formatClock } from './format'
import { expandSteps } from './session'
import { shuffle, spreadApart } from './shuffle'
import type { SessionMinutes } from './timer'
import type { Card, PracticeFocus, ReviewCard } from '@shared/types'

/**
 * Practice counts: `run` is the current right-in-a-row run, `best` the best one,
 * and `runBeforeMiss` keeps the run a miss cut so "I was right" can restore it.
 */
export interface PracticeTally {
  answered: number
  correct: number
  notYet: number
  run: number
  best: number
  runBeforeMiss: number
}

export const emptyTally: PracticeTally = {
  answered: 0,
  correct: 0,
  notYet: 0,
  run: 0,
  best: 0,
  runBeforeMiss: 0,
}

export function tallyAnswer(tally: PracticeTally, correct: boolean): PracticeTally {
  const run = correct ? tally.run + 1 : 0
  return {
    answered: tally.answered + 1,
    correct: tally.correct + (correct ? 1 : 0),
    notYet: tally.notYet + (correct ? 0 : 1),
    run,
    best: Math.max(tally.best, run),
    runBeforeMiss: correct ? tally.runBeforeMiss : tally.run,
  }
}

/** "I was right" on the card just missed: it counts as right and the run carries on. */
export function tallyOverride(tally: PracticeTally): PracticeTally {
  if (tally.notYet === 0) {
    return tally
  }
  const run = tally.runBeforeMiss + 1
  return {
    ...tally,
    correct: tally.correct + 1,
    notYet: tally.notYet - 1,
    run,
    best: Math.max(tally.best, run),
  }
}

/**
 * `timeUp` and `round` pick the ending; the rest are the stats shown on the summary.
 */
export interface PracticeSummaryData {
  timeUp?: { minutes: SessionMinutes }
  round?: { size: number }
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
  timeUp?: { minutes: SessionMinutes },
  round?: { size: number }
): PracticeSummaryData {
  return {
    timeUp,
    round,
    answered: tally.answered,
    right: tally.correct,
    notYet: tally.notYet,
    accuracy: formatAccuracy(tally.correct, tally.answered),
    bestRun: tally.best,
    // A timed-out session ran the whole timer, whatever the pauses and the finished card added.
    time: formatClock(timeUp ? timeUp.minutes * 60 : elapsedMs / 1000),
  }
}

/**
 * The cards practice asks for some items: a meaning card and a reading card per item, as in a
 * review, then only the ones `focus` wants. A card with nothing to type is always kept.
 */
export function practiceSteps(items: Card[], focus: PracticeFocus): ReviewCard[] {
  return expandSteps(items).filter(
    step => focus === 'both' || step.question_type === focus || step.question_type === 'self-grade'
  )
}

/** The cards in a random order where an item's two cards are never next to each other. */
export function arrangeSteps(steps: ReviewCard[]): ReviewCard[] {
  return spreadApart(shuffle(steps), (a, b) => a.id === b.id)
}

/** What makes a card count once in a round: the item and the question. */
export const stepKey = (step: ReviewCard): string => `${step.id}:${step.question_type}`
