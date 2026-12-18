import { nearestRetentionChoice, offersFocus } from '@shared/domain'
import type { AnswerMode, DatasetSummary, PracticeFocus } from '@shared/types'
import { ANSWER_MODE_LABELS } from './answerModes'
import type { SessionLength } from './sessionLength'

/** The categories of a deck's settings, and the Deck settings modal's list of them. */
export type DeckCategory = 'answer' | 'focus' | 'length' | 'memory'
export type DeckView = 'home' | DeckCategory

export const DECK_TITLES: Record<DeckCategory, string> = {
  answer: 'How you answer',
  focus: 'What to practice',
  length: 'Session length',
  memory: 'Memory',
}

/**
 * The cards a deck shows, in order. A smart-review deck has its memory; a practice deck chooses
 * what to practice only when its items have both a meaning and a reading.
 */
export function deckCategories(deck: Pick<DatasetSummary, 'mode' | 'ask'>): DeckCategory[] {
  if (deck.mode === 'srs') {
    return ['answer', 'length', 'memory']
  }
  return offersFocus(deck.ask) ? ['answer', 'focus', 'length'] : ['answer', 'length']
}

/**
 * `length` is the deck's effective session length; `retention` is the deck's memory target.
 */
export interface DeckValues {
  mode: DatasetSummary['mode']
  answer: AnswerMode
  focus: PracticeFocus
  length: SessionLength
  custom: boolean
  retention: number
}

/** One card's line: a label when the length is the deck's own or follows Settings, and the text. */
export interface CardSummary {
  tag?: 'Custom' | 'Same as Settings'
  text: string
}

const FOCUS_TEXT: Record<PracticeFocus, string> = {
  both: 'Meaning + reading',
  meaning: 'Meaning',
  reading: 'Reading',
}

/** "Balanced · 90%": the nearest of the three choices, with the exact target. */
export function retentionText(retention: number): string {
  const nearest = nearestRetentionChoice(retention)
  return `${nearest.label} · ${Math.round(retention * 100)}%`
}

function lengthText({ on, amount }: SessionLength, mode: DatasetSummary['mode']): string {
  if (mode === 'srs') {
    return on ? `${amount} cards` : 'All due'
  }
  return on ? `Round of ${amount}` : 'Endless'
}

/** One line per category with its current choice, so most checks need no tap. */
export function deckSummaries(values: DeckValues): Record<DeckCategory, CardSummary> {
  return {
    answer: { text: ANSWER_MODE_LABELS[values.answer] },
    focus: { text: FOCUS_TEXT[values.focus] },
    length: {
      tag: values.custom ? 'Custom' : 'Same as Settings',
      text: lengthText(values.length, values.mode),
    },
    memory: { text: retentionText(values.retention) },
  }
}
