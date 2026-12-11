import { describe, expect, it } from 'vitest'
import { chosenAnswerMode, readPrefs, withAnswerMode, withSessionTimer, writePrefs } from './prefs'
import { DEFAULT_SESSION } from './timer'

const DEFAULT_GLOBAL = { sessionTimer: DEFAULT_SESSION }

const storageWith = (value: string | null) => ({ getItem: () => value })

describe('readPrefs', () => {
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
      global: { sessionTimer: { on: true, amount: 5, unit: 'minutes' as const } },
      decks: { words: { answer: 'check' as const } },
    }
    writePrefs(prefs, { setItem: (_key, value) => (saved = value) })

    expect(readPrefs(storageWith(saved))).toEqual(prefs)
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
