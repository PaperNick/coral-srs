import { describe, expect, it } from 'vitest'
import {
  chosenAnswerMode,
  readPrefs,
  withAnswerMode,
  chosenFocus,
  chosenSessionLength,
  effectiveSessionLength,
  isDeckHidden,
  withDeckFocus,
  withDeckHidden,
  withOnlyDecksShown,
  withDeckSessionLength,
  withRatingButtons,
  withSessionLength,
  withSessionTimer,
  withoutDeck,
  writePrefs,
} from './prefs'
import { DEFAULT_RATING_COUNT } from './ratings'
import { DEFAULT_SESSION_LENGTH } from './sessionLength'
import { DEFAULT_SESSION } from './timer'

const DEFAULT_GLOBAL = {
  sessionTimer: DEFAULT_SESSION,
  sessionLength: DEFAULT_SESSION_LENGTH,
  ratingButtons: DEFAULT_RATING_COUNT,
}

const storageWith = (value: string | null) => ({ getItem: () => value })

describe('readPrefs', () => {
  it('keeps a saved choice of rating buttons and ignores anything else', () => {
    const four = JSON.stringify({ global: { ratingButtons: 4 } })
    const three = JSON.stringify({ global: { ratingButtons: 3 } })
    expect(readPrefs(storageWith(four)).global.ratingButtons).toBe(4)
    expect(readPrefs(storageWith(three)).global.ratingButtons).toBe(2)
  })

  it('is empty when nothing is saved', () => {
    expect(readPrefs(storageWith(null))).toEqual({
      global: DEFAULT_GLOBAL,
      decks: {},
    })
  })

  it('reads a saved answer mode per deck', () => {
    const saved = JSON.stringify({ decks: { words: { answer: 'check' } } })

    expect(chosenAnswerMode(readPrefs(storageWith(saved)), 'words')).toBe('check')
  })

  it('ignores unknown modes and unknown keys', () => {
    const saved = JSON.stringify({
      extra: 1,
      decks: { words: { answer: 'flip' }, kana: { answer: 'type' } },
    })

    expect(readPrefs(storageWith(saved))).toEqual({
      global: DEFAULT_GLOBAL,
      decks: { kana: { answer: 'type' } },
    })
  })

  it('survives a damaged value', () => {
    const empty = { global: DEFAULT_GLOBAL, decks: {} }
    expect(readPrefs(storageWith('{nope'))).toEqual(empty)
    expect(readPrefs(storageWith('null'))).toEqual(empty)
  })
})

describe('withAnswerMode', () => {
  it('sets a deck without touching the others', () => {
    const prefs = withAnswerMode(
      { global: DEFAULT_GLOBAL, decks: { kana: { answer: 'type' } } },
      'words',
      'check'
    )

    expect(prefs.decks).toEqual({ kana: { answer: 'type' }, words: { answer: 'check' } })
  })

  it('clears a deck so its default applies', () => {
    const prefs = withAnswerMode(
      { global: DEFAULT_GLOBAL, decks: { words: { answer: 'check' } } },
      'words',
      null
    )

    expect(chosenAnswerMode(prefs, 'words')).toBeUndefined()
  })
})

describe('writePrefs', () => {
  it('saves what readPrefs reads back', () => {
    let saved = ''
    const prefs = {
      global: {
        sessionTimer: { on: true, amount: 5, unit: 'minutes' as const },
        sessionLength: { on: false, amount: 100 },
        ratingButtons: 4 as const,
      },
      decks: { words: { answer: 'check' as const } },
    }
    writePrefs(prefs, { setItem: (_key, value) => (saved = value) })

    expect(readPrefs(storageWith(saved))).toEqual(prefs)
  })
})

describe('rating buttons pref', () => {
  it('sets the count without touching the other globals or decks', () => {
    const prefs = withRatingButtons(
      { global: DEFAULT_GLOBAL, decks: { words: { answer: 'check' } } },
      4
    )

    expect(prefs.global.ratingButtons).toBe(4)
    expect(prefs.global.sessionTimer).toEqual(DEFAULT_SESSION)
    expect(prefs.global.sessionLength).toEqual(DEFAULT_SESSION_LENGTH)
    expect(chosenAnswerMode(prefs, 'words')).toBe('check')
  })
})

describe('session timer pref', () => {
  it('reads a saved timer and keeps the deck choices', () => {
    const saved = JSON.stringify({
      global: { sessionTimer: { on: true, amount: 2, unit: 'hours' } },
      decks: { words: { answer: 'check' } },
    })
    const prefs = readPrefs(storageWith(saved))

    expect(prefs.global.sessionTimer).toEqual({ on: true, amount: 2, unit: 'hours' })
    expect(chosenAnswerMode(prefs, 'words')).toBe('check')
  })

  it('ignores a timer the stepper cannot make', () => {
    const saved = JSON.stringify({
      global: { sessionTimer: { on: true, amount: 0, unit: 'minutes' } },
    })

    expect(readPrefs(storageWith(saved)).global.sessionTimer).toEqual(DEFAULT_SESSION)
  })

  it('sets the timer without touching decks', () => {
    const prefs = withSessionTimer(
      { global: DEFAULT_GLOBAL, decks: { words: { answer: 'check' } } },
      { on: true, amount: 25, unit: 'minutes' }
    )

    expect(prefs.global.sessionTimer).toEqual({ on: true, amount: 25, unit: 'minutes' })
    expect(chosenAnswerMode(prefs, 'words')).toBe('check')
  })
})

describe('session length pref', () => {
  it('starts at 50 items', () => {
    expect(readPrefs(storageWith(null)).global.sessionLength).toEqual({ on: true, amount: 50 })
  })

  it('reads a saved limit and ignores one the stepper cannot make', () => {
    const good = JSON.stringify({ global: { sessionLength: { on: false, amount: 200 } } })
    const bad = JSON.stringify({ global: { sessionLength: { on: true, amount: 55 } } })

    expect(readPrefs(storageWith(good)).global.sessionLength).toEqual({ on: false, amount: 200 })
    expect(readPrefs(storageWith(bad)).global.sessionLength).toEqual(DEFAULT_SESSION_LENGTH)
  })

  it('sets the length without touching the timer or decks', () => {
    const prefs = withSessionLength(
      { global: DEFAULT_GLOBAL, decks: { words: { answer: 'check' } } },
      { on: true, amount: 100 }
    )

    expect(prefs.global.sessionLength).toEqual({ on: true, amount: 100 })
    expect(prefs.global.sessionTimer).toEqual(DEFAULT_SESSION)
    expect(chosenAnswerMode(prefs, 'words')).toBe('check')
  })
})

describe('a deck session length', () => {
  const base = { global: DEFAULT_GLOBAL, decks: { words: { answer: 'check' as const } } }

  it('follows Settings until the deck has its own', () => {
    expect(effectiveSessionLength(base, 'words')).toEqual({ on: true, amount: 50 })

    const own = withDeckSessionLength(base, 'words', { on: false, amount: 40 })
    expect(effectiveSessionLength(own, 'words')).toEqual({ on: false, amount: 40 })
    expect(effectiveSessionLength(own, 'kana')).toEqual({ on: true, amount: 50 })
  })

  it('keeps following Settings when Settings changes, and keeps its own choice when it has one', () => {
    const following = withSessionLength(base, { on: true, amount: 60 })
    expect(effectiveSessionLength(following, 'words')).toEqual({ on: true, amount: 60 })
    // Nothing was stored for the deck: it only reads Settings.
    expect(following.decks.words).toEqual({ answer: 'check' })

    // A deck whose own choice happens to equal the old Settings value stays where it was put.
    const own = withDeckSessionLength(base, 'words', { on: true, amount: 50 })
    const changed = withSessionLength(own, { on: true, amount: 60 })
    expect(effectiveSessionLength(changed, 'words')).toEqual({ on: true, amount: 50 })
  })

  it('keeps the answer mode, and clearing it goes back to Settings', () => {
    const own = withDeckSessionLength(base, 'words', { on: true, amount: 20 })
    const cleared = withDeckSessionLength(own, 'words', null)

    expect(chosenSessionLength(own, 'words')).toEqual({ on: true, amount: 20 })
    expect(chosenAnswerMode(own, 'words')).toBe('check')
    expect(chosenSessionLength(cleared, 'words')).toBeUndefined()
    expect(chosenAnswerMode(cleared, 'words')).toBe('check')
  })

  it('drops a deck that has nothing left, and keeps the length when the answer mode clears', () => {
    const only = withDeckSessionLength({ global: DEFAULT_GLOBAL, decks: {} }, 'kana', null)
    expect(only.decks).toEqual({})

    const both = withDeckSessionLength(base, 'words', { on: true, amount: 20 })
    const noAnswer = withAnswerMode(both, 'words', null)
    expect(noAnswer.decks.words).toEqual({ sessionLength: { on: true, amount: 20 } })
  })

  it('reads a saved deck length and ignores one the stepper cannot make', () => {
    const saved = JSON.stringify({
      decks: {
        words: { sessionLength: { on: true, amount: 20 } },
        kana: { sessionLength: { on: true, amount: 25 } },
      },
    })
    const prefs = readPrefs(storageWith(saved))

    expect(chosenSessionLength(prefs, 'words')).toEqual({ on: true, amount: 20 })
    expect(prefs.decks.kana).toBeUndefined()
  })
})

describe('a deck practice focus', () => {
  const base = { global: DEFAULT_GLOBAL, decks: { kanji: { answer: 'check' as const } } }

  it('is set per deck and keeps the other choices', () => {
    const prefs = withDeckFocus(base, 'kanji', 'meaning')

    expect(chosenFocus(prefs, 'kanji')).toBe('meaning')
    expect(chosenAnswerMode(prefs, 'kanji')).toBe('check')
    expect(chosenFocus(prefs, 'kana')).toBeUndefined()
  })

  it('clears back to the default, and drops a deck with nothing left', () => {
    const set = withDeckFocus({ global: DEFAULT_GLOBAL, decks: {} }, 'kanji', 'reading')
    expect(withDeckFocus(set, 'kanji', null).decks).toEqual({})
  })

  it('reads a saved focus and ignores one it does not know', () => {
    const saved = JSON.stringify({
      decks: { kanji: { focus: 'reading' }, kana: { focus: 'everything' } },
    })
    const prefs = readPrefs(storageWith(saved))

    expect(chosenFocus(prefs, 'kanji')).toBe('reading')
    expect(prefs.decks.kana).toBeUndefined()
  })
})

describe('hidden decks', () => {
  it('reads a hidden deck and ignores anything else', () => {
    const saved = JSON.stringify({ decks: { a: { hidden: true }, b: { hidden: 'yes' }, c: {} } })
    const prefs = readPrefs(storageWith(saved))

    expect(isDeckHidden(prefs, 'a')).toBe(true)
    expect(isDeckHidden(prefs, 'b')).toBe(false)
    expect(isDeckHidden(prefs, 'missing')).toBe(false)
  })

  it('hides and shows a deck without touching its other choices', () => {
    const start = withAnswerMode(readPrefs(storageWith(null)), 'words', 'check')
    const hidden = withDeckHidden(start, 'words', true)

    expect(isDeckHidden(hidden, 'words')).toBe(true)
    expect(chosenAnswerMode(hidden, 'words')).toBe('check')
    expect(isDeckHidden(withDeckHidden(hidden, 'words', false), 'words')).toBe(false)
    expect(chosenAnswerMode(withDeckHidden(hidden, 'words', false), 'words')).toBe('check')
  })

  it('leaves no empty entry behind once a deck is shown again', () => {
    const shown = withDeckHidden(
      withDeckHidden(readPrefs(storageWith(null)), 'x', true),
      'x',
      false
    )

    expect(shown.decks).toEqual({})
  })

  it('shows only the chosen decks and keeps every other choice', () => {
    const start = withAnswerMode(readPrefs(storageWith(null)), 'ja-hira', 'check')
    const prefs = withOnlyDecksShown(
      start,
      ['ja-hira', 'ja-words', 'bg-abc'],
      new Set(['ja-words'])
    )

    expect(isDeckHidden(prefs, 'ja-hira')).toBe(true)
    expect(isDeckHidden(prefs, 'ja-words')).toBe(false)
    expect(isDeckHidden(prefs, 'bg-abc')).toBe(true)
    expect(chosenAnswerMode(prefs, 'ja-hira')).toBe('check')
  })

  it('survives a save and a read', () => {
    let saved = ''
    writePrefs(withDeckHidden(readPrefs(storageWith(null)), 'x', true), {
      setItem: (_key, value) => {
        saved = value
      },
    })

    expect(isDeckHidden(readPrefs(storageWith(saved)), 'x')).toBe(true)
  })
})

describe('withoutDeck', () => {
  it('drops one deck and keeps the rest, returning the same prefs when there is nothing to drop', () => {
    const prefs = {
      global: DEFAULT_GLOBAL,
      decks: {
        words: { answer: 'check' as const },
        kana: { hidden: true as const },
      },
    }

    expect(withoutDeck(prefs, 'words')).toEqual({
      global: DEFAULT_GLOBAL,
      decks: { kana: { hidden: true } },
    })
    expect(withoutDeck(prefs, 'missing')).toBe(prefs)
  })
})
