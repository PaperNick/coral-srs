import { describe, expect, it } from 'vitest'
import type { DatasetSummary } from '@shared/types'
import { decksOf, isNewLearner, languageOptions, pickedNote, sampleWords } from './welcome'

const deck = (changes: Partial<DatasetSummary>) =>
  ({
    id: 'deck',
    name: 'Deck',
    mode: 'srs',
    unit: 'words',
    total: 2000,
    ...changes,
  }) as DatasetSummary

const DECKS = [
  deck({ id: 'ja-hira', name: 'Hiragana', language: 'ja', mode: 'practice', total: 46 }),
  deck({ id: 'ja-words', name: 'Japanese Words', language: 'ja' }),
  deck({ id: 'bg-abc', name: 'Bulgarian Alphabet', language: 'bg', mode: 'practice', total: 30 }),
]

describe('isNewLearner', () => {
  it('is true until any deck has progress', () => {
    expect(isNewLearner(DECKS)).toBe(true)
    expect(isNewLearner([...DECKS, deck({ learning: 1 })])).toBe(false)
    expect(isNewLearner([...DECKS, deck({ reef: 1 })])).toBe(false)
  })

  it('is false with no decks to pick from', () => {
    expect(isNewLearner([])).toBe(false)
  })
})

describe('languageOptions', () => {
  it('says what each language holds', () => {
    expect(languageOptions(DECKS).map(option => [option.name, option.about])).toEqual([
      ['Japanese', 'Hiragana · 2,000 words'],
      ['Bulgarian', 'Alphabet'],
    ])
  })
})

describe('decksOf', () => {
  it('keeps the picked languages, or everything when none is picked', () => {
    expect(decksOf(DECKS, ['bg']).map(entry => entry.id)).toEqual(['bg-abc'])
    expect(decksOf(DECKS, [])).toEqual(DECKS)
  })
})

describe('sampleWords', () => {
  it('comes from a language that has samples, or not at all', () => {
    expect(sampleWords(DECKS)?.language).toBe('ja')
    expect(sampleWords([deck({ language: 'fi' })])).toBeNull()
  })
})

describe('pickedNote', () => {
  it('names the languages', () => {
    expect(pickedNote(['ko', 'ja'])).toBe('Showing Korean and Japanese. Add more in Decks.')
    expect(pickedNote(['ko', 'ja', 'bg'])).toBe(
      'Showing Korean, Japanese and Bulgarian. Add more in Decks.'
    )
    expect(pickedNote([])).toBe('')
  })
})
