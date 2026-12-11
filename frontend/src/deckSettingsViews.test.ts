import { describe, expect, it } from 'vitest'
import { deckCategories, deckSummaries } from './deckSettingsViews'
import type { DeckValues } from './deckSettingsViews'

describe('deckCategories', () => {
  it('gives a smart-review deck its steps', () => {
    expect(deckCategories({ mode: 'srs' })).toEqual(['answer', 'length', 'steps'])
  })

  it('offers what to practice only for a practice deck that asks both', () => {
    expect(deckCategories({ mode: 'practice' })).toEqual(['answer', 'focus', 'length'])
    expect(deckCategories({ mode: 'practice', ask: ['meaning', 'reading'] })).toEqual([
      'answer',
      'focus',
      'length',
    ])
    expect(deckCategories({ mode: 'practice', ask: ['reading'] })).toEqual(['answer', 'length'])
  })
})

const base: DeckValues = {
  mode: 'srs',
  answer: 'type',
  focus: 'both',
  length: { on: true, amount: 50 },
  custom: false,
  steps: '8 steps · 1h → 20d',
}

describe('deckSummaries', () => {
  it('says the current choice for each card', () => {
    expect(deckSummaries(base)).toEqual({
      answer: { text: 'Type it' },
      focus: { text: 'Meaning + reading' },
      length: { tag: 'Same as Settings', text: '50 cards' },
      steps: { text: '8 steps · 1h → 20d' },
    })
  })

  it("marks a length that is the deck's own, in the words of its kind of deck", () => {
    const own = { ...base, custom: true }

    expect(deckSummaries({ ...own, length: { on: false, amount: 50 } }).length).toEqual({
      tag: 'Custom',
      text: 'All due',
    })
    expect(deckSummaries({ ...own, mode: 'practice' }).length).toEqual({
      tag: 'Custom',
      text: 'Round of 50',
    })
    expect(
      deckSummaries({ ...own, mode: 'practice', length: { on: false, amount: 20 } }).length
    ).toEqual({ tag: 'Custom', text: 'Endless' })
  })

  it('names what is practiced and how the deck is answered', () => {
    const summaries = deckSummaries({ ...base, answer: 'check', focus: 'reading' })

    expect(summaries.answer.text).toBe('Check yourself')
    expect(summaries.focus.text).toBe('Reading')
  })
})
