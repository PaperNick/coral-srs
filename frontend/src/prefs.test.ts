import { describe, expect, it } from 'vitest'
import { chosenAnswerMode, readPrefs, withAnswerMode, writePrefs } from './prefs'

const storageWith = (value: string | null) => ({ getItem: () => value })

describe('readPrefs', () => {
  it('is empty when nothing is saved', () => {
    expect(readPrefs(storageWith(null))).toEqual({ decks: {} })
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

    expect(readPrefs(storageWith(saved))).toEqual({ decks: { kana: { answer: 'type' } } })
  })

  it('survives a damaged value', () => {
    expect(readPrefs(storageWith('{nope'))).toEqual({ decks: {} })
    expect(readPrefs(storageWith('null'))).toEqual({ decks: {} })
  })
})

describe('withAnswerMode', () => {
  it('sets a deck without touching the others', () => {
    const prefs = withAnswerMode({ decks: { kana: { answer: 'type' } } }, 'words', 'check')

    expect(prefs.decks).toEqual({ kana: { answer: 'type' }, words: { answer: 'check' } })
  })

  it('clears a deck so its default applies', () => {
    const prefs = withAnswerMode({ decks: { words: { answer: 'check' } } }, 'words', null)

    expect(chosenAnswerMode(prefs, 'words')).toBeUndefined()
  })
})

describe('writePrefs', () => {
  it('saves what readPrefs reads back', () => {
    let saved = ''
    writePrefs(
      { decks: { words: { answer: 'check' } } },
      { setItem: (_key, value) => (saved = value) }
    )

    expect(readPrefs(storageWith(saved))).toEqual({ decks: { words: { answer: 'check' } } })
  })
})
