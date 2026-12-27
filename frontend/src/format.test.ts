import { describe, expect, it } from 'vitest'
import {
  formatAccuracy,
  formatClock,
  formatCount,
  formatItems,
  itemNoun,
  itemNounHeading,
  itemNounPlural,
  itemNounSingular,
  spelledCount,
} from './format'

describe('formatAccuracy', () => {
  it('rounds to the nearest whole percent', () => {
    expect(formatAccuracy(1, 3)).toBe('33%')
    expect(formatAccuracy(2, 3)).toBe('67%')
  })

  it('defaults to 100% when nothing was answered', () => {
    expect(formatAccuracy(0, 0)).toBe('100%')
  })

  it('handles perfect and zero scores', () => {
    expect(formatAccuracy(5, 5)).toBe('100%')
    expect(formatAccuracy(0, 5)).toBe('0%')
  })
})

describe('formatCount', () => {
  it('shows a count in full up to 9,999', () => {
    expect(formatCount(0)).toBe('0')
    expect(formatCount(999)).toBe('999')
    expect(formatCount(1000)).toBe('1,000')
    expect(formatCount(9234)).toBe('9,234')
    expect(formatCount(9999)).toBe('9,999')
  })

  it('shortens from 10,000 with one decimal, rounding down', () => {
    expect(formatCount(10_000)).toBe('10k')
    expect(formatCount(10_243)).toBe('10.2k')
    expect(formatCount(12_345)).toBe('12.3k')
    expect(formatCount(99_999)).toBe('99.9k')
  })

  it('drops the decimal from 100k, and uses M from a million', () => {
    expect(formatCount(100_000)).toBe('100k')
    expect(formatCount(102_345)).toBe('102k')
    expect(formatCount(999_999)).toBe('999k')
    expect(formatCount(1_000_000)).toBe('1M')
    expect(formatCount(1_250_000)).toBe('1.2M')
    expect(formatCount(12_300_000)).toBe('12.3M')
    expect(formatCount(123_000_000)).toBe('123M')
  })

  it('shortens from 1,000 when tight, with a decimal only below 10k', () => {
    expect(formatCount(999, true)).toBe('999')
    expect(formatCount(1000, true)).toBe('1k')
    expect(formatCount(2350, true)).toBe('2.3k')
    expect(formatCount(9999, true)).toBe('9.9k')
    expect(formatCount(12_345, true)).toBe('12k')
    expect(formatCount(102_345, true)).toBe('102k')
    expect(formatCount(1_250_000, true)).toBe('1.2M')
  })

  it('never goes negative or fractional', () => {
    expect(formatCount(-3)).toBe('0')
    expect(formatCount(7.9)).toBe('7')
  })
})

describe('formatClock', () => {
  it('shows minutes and padded seconds', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(161)).toBe('2:41')
  })

  it('switches to hours and minutes from an hour on', () => {
    expect(formatClock(3599)).toBe('59:59')
    expect(formatClock(3600)).toBe('1h')
    expect(formatClock(4800)).toBe('1h 20m')
    expect(formatClock(3930)).toBe('1h 5m')
    expect(formatClock(999 * 3600)).toBe('999h')
  })

  it('rounds and never goes negative', () => {
    expect(formatClock(59.6)).toBe('1:00')
    expect(formatClock(-5)).toBe('0:00')
  })
})

describe('spelledCount', () => {
  it('spells small counts', () => {
    expect(spelledCount(1)).toBe('One')
    expect(spelledCount(5)).toBe('Five')
    expect(spelledCount(25)).toBe('25')
    expect(spelledCount(1500)).toBe('1,500')
    expect(spelledCount(20)).toBe('Twenty')
  })

  it('uses digits past twenty', () => {
    expect(spelledCount(21)).toBe('21')
  })
})

describe('formatItems', () => {
  it("puts the deck's own word after the count", () => {
    expect(formatItems(46, 'characters')).toBe('46 characters')
    expect(formatItems(5477, 'words')).toBe('5,477 words')
    expect(formatItems(103, 'kanji')).toBe('103 kanji')
  })

  it('says "card" for a deck with no unit, and drops the plural s for one', () => {
    expect(formatItems(3)).toBe('3 cards')
    expect(formatItems(1, 'words')).toBe('1 word')
    expect(formatItems(1, 'kanji')).toBe('1 kanji')
  })
})

describe('itemNoun', () => {
  it('uses the deck unit singular or plural for the count', () => {
    expect(itemNoun(1, 'words')).toBe('word')
    expect(itemNoun(2, 'words')).toBe('words')
    expect(itemNoun(1, 'characters')).toBe('character')
    expect(itemNoun(3, 'characters')).toBe('characters')
    expect(itemNoun(1, 'kanji')).toBe('kanji')
    expect(itemNoun(2, 'kanji')).toBe('kanji')
  })

  it('falls back to cards when the deck has no unit', () => {
    expect(itemNoun(1)).toBe('card')
    expect(itemNoun(2)).toBe('cards')
    expect(itemNoun(1, '')).toBe('card')
    expect(itemNoun(2, '')).toBe('cards')
  })
})

describe('itemNounPlural', () => {
  it('returns the plural deck unit, falling back to cards', () => {
    expect(itemNounPlural('words')).toBe('words')
    expect(itemNounPlural('characters')).toBe('characters')
    expect(itemNounPlural('kanji')).toBe('kanji')
    expect(itemNounPlural()).toBe('cards')
    expect(itemNounPlural('')).toBe('cards')
  })
})

describe('itemNounSingular', () => {
  it('returns the singular deck unit, falling back to cards', () => {
    expect(itemNounSingular('words')).toBe('word')
    expect(itemNounSingular('characters')).toBe('character')
    expect(itemNounSingular('kanji')).toBe('kanji')
    expect(itemNounSingular()).toBe('card')
    expect(itemNounSingular('')).toBe('card')
  })
})

describe('itemNounHeading', () => {
  it('capitalizes the plural deck unit for headings and labels', () => {
    expect(itemNounHeading('words')).toBe('Words')
    expect(itemNounHeading('characters')).toBe('Characters')
    expect(itemNounHeading('kanji')).toBe('Kanji')
    expect(itemNounHeading()).toBe('Cards')
    expect(itemNounHeading('')).toBe('Cards')
  })
})
