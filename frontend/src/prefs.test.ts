import { describe, expect, it } from 'vitest'
import {
  chosenAnswerMode,
  readPrefs,
  withAnswerMode,
  withSessionMinutes,
  writePrefs,
} from './prefs'

const storageWith = (value: string | null) => ({ getItem: () => value })

describe('readPrefs', () => {
  it('is empty when nothing is saved', () => {
    expect(readPrefs(storageWith(null))).toEqual({ global: { sessionMinutes: 0 }, decks: {} })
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
      global: { sessionMinutes: 0 },
      decks: { kana: { answer: 'type' } },
    })
  })

  it('survives a damaged value', () => {
    const empty = { global: { sessionMinutes: 0 }, decks: {} }
    expect(readPrefs(storageWith('{nope'))).toEqual(empty)
    expect(readPrefs(storageWith('null'))).toEqual(empty)
  })
})

describe('withAnswerMode', () => {
  it('sets a deck without touching the others', () => {
    const prefs = withAnswerMode(
      { global: { sessionMinutes: 0 }, decks: { kana: { answer: 'type' } } },
      'words',
      'check'
    )

    expect(prefs.decks).toEqual({ kana: { answer: 'type' }, words: { answer: 'check' } })
  })

  it('clears a deck so its default applies', () => {
    const prefs = withAnswerMode(
      { global: { sessionMinutes: 0 }, decks: { words: { answer: 'check' } } },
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
      global: { sessionMinutes: 5 as const },
      decks: { words: { answer: 'check' as const } },
    }
    writePrefs(prefs, { setItem: (_key, value) => (saved = value) })

    expect(readPrefs(storageWith(saved))).toEqual(prefs)
  })
})

describe('session timer pref', () => {
  it('reads a saved length and keeps the deck choices', () => {
    const saved = JSON.stringify({
      global: { sessionMinutes: 10 },
      decks: { words: { answer: 'check' } },
    })
    const prefs = readPrefs(storageWith(saved))

    expect(prefs.global.sessionMinutes).toBe(10)
    expect(chosenAnswerMode(prefs, 'words')).toBe('check')
  })

  it('ignores a length that is not one of the offered ones', () => {
    const saved = JSON.stringify({ global: { sessionMinutes: 7 } })

    expect(readPrefs(storageWith(saved)).global.sessionMinutes).toBe(0)
  })

  it('sets the length without touching decks', () => {
    const prefs = withSessionMinutes(
      { global: { sessionMinutes: 0 }, decks: { words: { answer: 'check' } } },
      5
    )

    expect(prefs.global.sessionMinutes).toBe(5)
    expect(chosenAnswerMode(prefs, 'words')).toBe('check')
  })
})
