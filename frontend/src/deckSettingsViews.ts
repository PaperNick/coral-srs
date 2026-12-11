import { offersFocus } from '@shared/domain'
import type { AnswerMode, DatasetSummary, PracticeFocus } from '@shared/types'
import type { SessionLength } from './sessionLength'

/** The categories of a deck's settings, and the Deck settings modal's list of them. */
export type DeckCategory = 'answer' | 'focus' | 'length' | 'steps'
/** The steps card opens the steps editor, its own dialog, so it has no view here. */
export type DeckView = 'home' | Exclude<DeckCategory, 'steps'>

export const DECK_TITLES: Record<DeckCategory, string> = {
  answer: 'How you answer',
  focus: 'What to practice',
  length: 'Session length',
  steps: 'Review steps',
}

/**
 * The cards a deck shows, in order. A smart-review deck has its steps; a practice deck chooses
 * what to practice only when its items have both a meaning and a reading.
 */
export function deckCategories(deck: Pick<DatasetSummary, 'mode' | 'ask'>): DeckCategory[] {
  if (deck.mode === 'srs') {
    return ['answer', 'length', 'steps']
  }
  return offersFocus(deck.ask) ? ['answer', 'focus', 'length'] : ['answer', 'length']
}

/**
 * `length` is the deck's effective session length; `steps` is "8 steps · 1h → 20d".
 */
export interface DeckValues {
  mode: DatasetSummary['mode']
  answer: AnswerMode
  focus: PracticeFocus
  length: SessionLength
  custom: boolean
  steps: string | undefined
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

function lengthText({ on, amount }: SessionLength, mode: DatasetSummary['mode']): string {
  if (mode === 'srs') {
    return on ? `${amount} cards` : 'All due'
  }
  return on ? `Round of ${amount}` : 'Endless'
}

/** One line per category with its current choice, so most checks need no tap. */
export function deckSummaries(values: DeckValues): Record<DeckCategory, CardSummary> {
  return {
    answer: { text: values.answer === 'check' ? 'Check yourself' : 'Type it' },
    focus: { text: FOCUS_TEXT[values.focus] },
    length: {
      tag: values.custom ? 'Custom' : 'Same as Settings',
      text: lengthText(values.length, values.mode),
    },
    steps: { text: values.steps ?? '' },
  }
}
