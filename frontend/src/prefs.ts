import type { AnswerMode } from '@shared/types'
import { isSessionMinutes } from './timer'
import type { SessionMinutes } from './timer'

const KEY = 'coralsrs-prefs'

/** The person's own choices. Deck JSON only supplies defaults; these win. */
export interface Prefs {
  /** Choices that apply everywhere on this device. */
  global: { sessionMinutes: SessionMinutes }
  decks: Record<string, { answer?: AnswerMode }>
}

type Reader = Pick<Storage, 'getItem'>
type Writer = Pick<Storage, 'setItem'>

const isAnswerMode = (value: unknown): value is AnswerMode => value === 'type' || value === 'check'

/** Read the saved prefs. Anything unreadable or unknown is ignored, never an error. */
export function readPrefs(storage: Reader = window.localStorage): Prefs {
  const prefs: Prefs = { global: { sessionMinutes: 0 }, decks: {} }
  try {
    const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '{}')
    const read = saved as {
      global?: { sessionMinutes?: unknown }
      decks?: Record<string, { answer?: unknown }>
    } | null
    if (isSessionMinutes(read?.global?.sessionMinutes)) {
      prefs.global.sessionMinutes = read.global.sessionMinutes
    }
    const decks = read?.decks
    for (const [id, deck] of Object.entries(decks ?? {})) {
      if (isAnswerMode(deck?.answer)) {
        prefs.decks[id] = { answer: deck.answer }
      }
    }
  } catch {
    // A damaged value just means no saved choices.
  }
  return prefs
}

export function writePrefs(prefs: Prefs, storage: Writer = window.localStorage): void {
  storage.setItem(KEY, JSON.stringify(prefs))
}

export function chosenAnswerMode(prefs: Prefs, deckId: string): AnswerMode | undefined {
  return prefs.decks[deckId]?.answer
}

/** The prefs with one deck's answer mode set; `null` clears it, so the deck default applies. */
export function withAnswerMode(prefs: Prefs, deckId: string, mode: AnswerMode | null): Prefs {
  const decks = { ...prefs.decks }
  if (mode === null) {
    delete decks[deckId]
  } else {
    decks[deckId] = { ...decks[deckId], answer: mode }
  }
  return { ...prefs, decks }
}

/** The prefs with the session timer length set; 0 turns it off. */
export function withSessionMinutes(prefs: Prefs, minutes: SessionMinutes): Prefs {
  return { ...prefs, global: { ...prefs.global, sessionMinutes: minutes } }
}
