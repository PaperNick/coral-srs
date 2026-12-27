import { isDesiredRetention } from '@shared/domain'
import type { AnswerMode, PracticeFocus } from '@shared/types'
import { DEFAULT_RATING_COUNT, isRatingCount } from './ratings'
import type { RatingCount } from './ratings'
import { DEFAULT_SESSION_LENGTH, isSessionLength } from './sessionLength'
import type { SessionLength } from './sessionLength'
import { DEFAULT_SESSION, isSessionSetting } from './timer'
import type { SessionSetting } from './timer'

const KEY = 'coralsrs-prefs'

/**
 * The person's own choices on this device. `global` applies everywhere; `decks` holds
 * per-deck overrides. Deck JSON only supplies defaults; these win.
 */
export interface Prefs {
  global: { sessionTimer: SessionSetting; sessionLength: SessionLength; ratingButtons: RatingCount }
  decks: Record<string, DeckPrefs>
}

/**
 * Per-deck overrides: missing `sessionLength` follows Settings, `focus` applies only to practice
 * decks that ask both, `retention` is the learner's memory target for a smart-review deck (the
 * deck file's value applies without it), and `hidden` removes the deck from the dashboard while
 * keeping progress.
 */
export interface DeckPrefs {
  answer?: AnswerMode
  retention?: number
  sessionLength?: SessionLength
  focus?: PracticeFocus
  hidden?: true
}

type Reader = Pick<Storage, 'getItem'>
type Writer = Pick<Storage, 'setItem'>

const isAnswerMode = (value: unknown): value is AnswerMode => value === 'type' || value === 'check'

const isFocus = (value: unknown): value is PracticeFocus =>
  value === 'both' || value === 'meaning' || value === 'reading'

/** Read the saved prefs. Anything unreadable or unknown is ignored, never an error. */
export function readPrefs(storage: Reader = window.localStorage): Prefs {
  const prefs: Prefs = {
    global: {
      sessionTimer: DEFAULT_SESSION,
      sessionLength: DEFAULT_SESSION_LENGTH,
      ratingButtons: DEFAULT_RATING_COUNT,
    },
    decks: {},
  }
  try {
    const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '{}')
    const read = saved as {
      global?: { sessionTimer?: unknown; sessionLength?: unknown; ratingButtons?: unknown }
      decks?: Record<
        string,
        {
          answer?: unknown
          retention?: unknown
          sessionLength?: unknown
          focus?: unknown
          hidden?: unknown
        }
      >
    } | null
    const global = read?.global
    if (isSessionSetting(global?.sessionTimer)) {
      const { on, amount, unit } = global.sessionTimer
      prefs.global.sessionTimer = { on, amount, unit }
    }
    if (isSessionLength(global?.sessionLength)) {
      const { on, amount } = global.sessionLength
      prefs.global.sessionLength = { on, amount }
    }
    if (isRatingCount(global?.ratingButtons)) {
      prefs.global.ratingButtons = global.ratingButtons
    }
    const decks = read?.decks
    for (const [id, deck] of Object.entries(decks ?? {})) {
      const entry: DeckPrefs = {}
      if (isAnswerMode(deck?.answer)) {
        entry.answer = deck.answer
      }
      if (isDesiredRetention(deck?.retention)) {
        entry.retention = deck.retention
      }
      if (isSessionLength(deck?.sessionLength)) {
        const { on, amount } = deck.sessionLength
        entry.sessionLength = { on, amount }
      }
      if (isFocus(deck?.focus)) {
        entry.focus = deck.focus
      }
      if (deck?.hidden === true) {
        entry.hidden = true
      }
      if (Object.keys(entry).length > 0) {
        prefs.decks[id] = entry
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
  return withDeckPrefs(prefs, deckId, { answer: mode ?? undefined })
}

/** One deck's prefs with some keys changed; an `undefined` value clears a key, and a deck left empty goes. */
function withDeckPrefs(prefs: Prefs, deckId: string, changes: Partial<DeckPrefs>): Prefs {
  const entry: DeckPrefs = { ...prefs.decks[deckId], ...changes }
  for (const key of Object.keys(entry) as (keyof DeckPrefs)[]) {
    if (entry[key] === undefined) {
      delete entry[key]
    }
  }
  const decks = { ...prefs.decks }
  if (Object.keys(entry).length === 0) {
    delete decks[deckId]
  } else {
    decks[deckId] = entry
  }
  return { ...prefs, decks }
}

function withGlobalPrefs(prefs: Prefs, changes: Partial<Prefs['global']>): Prefs {
  return { ...prefs, global: { ...prefs.global, ...changes } }
}

export function withSessionTimer(prefs: Prefs, sessionTimer: SessionSetting): Prefs {
  return withGlobalPrefs(prefs, { sessionTimer })
}

export function withSessionLength(prefs: Prefs, sessionLength: SessionLength): Prefs {
  return withGlobalPrefs(prefs, { sessionLength })
}

export function withRatingButtons(prefs: Prefs, ratingButtons: RatingCount): Prefs {
  return withGlobalPrefs(prefs, { ratingButtons })
}

export function chosenSessionLength(prefs: Prefs, deckId: string): SessionLength | undefined {
  return prefs.decks[deckId]?.sessionLength
}

/** The prefs with one deck's session length set; `null` clears it, so the deck follows Settings. */
export function withDeckSessionLength(
  prefs: Prefs,
  deckId: string,
  length: SessionLength | null
): Prefs {
  return withDeckPrefs(prefs, deckId, { sessionLength: length ?? undefined })
}

/** The session length a deck uses: its own choice, else the one in Settings. */
export function effectiveSessionLength(prefs: Prefs, deckId: string): SessionLength {
  return chosenSessionLength(prefs, deckId) ?? prefs.global.sessionLength
}

export function chosenRetention(prefs: Prefs, deckId: string): number | undefined {
  return prefs.decks[deckId]?.retention
}

/** The prefs with one deck's retention set; `null` clears it, so the deck file's value applies. */
export function withDeckRetention(prefs: Prefs, deckId: string, retention: number | null): Prefs {
  return withDeckPrefs(prefs, deckId, { retention: retention ?? undefined })
}

export function chosenFocus(prefs: Prefs, deckId: string): PracticeFocus | undefined {
  return prefs.decks[deckId]?.focus
}

/** The prefs with one deck's practice focus set; `null` clears it, so practice asks both. */
export function withDeckFocus(prefs: Prefs, deckId: string, focus: PracticeFocus | null): Prefs {
  return withDeckPrefs(prefs, deckId, { focus: focus ?? undefined })
}

export function isDeckHidden(prefs: Prefs, deckId: string): boolean {
  return prefs.decks[deckId]?.hidden === true
}

export function withDeckHidden(prefs: Prefs, deckId: string, hidden: boolean): Prefs {
  return withDeckPrefs(prefs, deckId, { hidden: hidden ? true : undefined })
}

/** Shows only the decks in `shown` among `deckIds`, hiding the rest without losing any other choice. */
export function withOnlyDecksShown(
  prefs: Prefs,
  deckIds: readonly string[],
  shown: ReadonlySet<string>
): Prefs {
  return deckIds.reduce((next, deckId) => withDeckHidden(next, deckId, !shown.has(deckId)), prefs)
}

export function withoutDeck(prefs: Prefs, deckId: string): Prefs {
  if (!(deckId in prefs.decks)) {
    return prefs
  }
  const decks = { ...prefs.decks }
  delete decks[deckId]
  return { ...prefs, decks }
}
