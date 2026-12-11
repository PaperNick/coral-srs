import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  grade,
  gradeCard,
  gradeQuestion,
  normalize,
  parseMeanings,
} from '../../shared/domain/grading'
import { splitMeanings } from '../../shared/domain/meanings'

const mkItem = (characters: string, meanings: string[], readings: string[]) => ({
  characters,
  meanings,
  readings,
})

describe('grade (reading) - used by alphabet practice', () => {
  it('accepts an exact reading', () => {
    const r = grade('gada', mkItem('가다', [], ['gada']))
    assert.equal(Array.isArray(r) ? false : r.correct, true)
  })
  it('is case-insensitive', () => {
    const r = grade('  GADA ', mkItem('가다', [], ['gada']))
    assert.equal(Array.isArray(r) ? false : r.correct, true)
  })
  it('tolerates a near-miss typo (>=80%)', () => {
    const r = grade('gadaa', mkItem('가다', [], ['gada']))
    assert.equal(Array.isArray(r) ? false : r.correct, true)
  })
  it('rejects a different reading', () => {
    const r = grade('zzz', mkItem('가다', [], ['gada']))
    assert.equal(Array.isArray(r) ? false : r.correct, false)
  })
  it('returns accepted readings when input empty', () => {
    const r = grade('', mkItem('가다', [], ['gada']))
    assert.deepEqual(r, ['gada'])
  })
  it('matches any of multiple readings', () => {
    const r = grade('k', mkItem('ㄱ', [], ['g', 'k']))
    assert.equal(Array.isArray(r) ? false : r.correct, true)
  })
})

describe('gradeQuestion - reading', () => {
  it('accepts exact reading', () => {
    const r = gradeQuestion(mkItem('가다', ['To go'], ['gada']), 'gada', 'reading')
    assert.equal(r.correct, true)
    assert.equal(r.expectedDisplay, 'gada')
  })
  it('tolerates a typo', () => {
    const r = gradeQuestion(mkItem('가다', ['To go'], ['gada']), 'gad', 'reading')
    assert.equal(r.correct, false) // 75% < 80%
  })
})

describe('gradeQuestion - meaning', () => {
  const item = mkItem('가운데', ['In the middle'], ['gaunde'])
  it('accepts the exact meaning (case-insensitive)', () => {
    assert.equal(gradeQuestion(item, 'in the middle', 'meaning').correct, true)
    assert.equal(gradeQuestion(item, 'IN THE MIDDLE', 'meaning').correct, true)
  })
  it('accepts a typo of the meaning', () => {
    const r = gradeQuestion(
      mkItem('가능성', ['Possibility'], ['ganeungseong']),
      'posibility',
      'meaning'
    )
    assert.equal(r.correct, true)
  })
  it('accepts the core word of a multi-word meaning', () => {
    assert.equal(gradeQuestion(item, 'middle', 'meaning').correct, true)
  })
  it('rejects stopwords on their own', () => {
    assert.equal(gradeQuestion(item, 'the', 'meaning').correct, false)
  })
  it('grades meanings made entirely of stopwords (e.g. "To do")', () => {
    const allStopwords = mkItem('하다', ['To do'], ['hada'])
    assert.equal(gradeQuestion(allStopwords, 'to do', 'meaning').correct, true)
    assert.equal(gradeQuestion(allStopwords, 'To do', 'meaning').correct, true)
    assert.equal(gradeQuestion(allStopwords, 'TO DO', 'meaning').correct, true)
    assert.equal(gradeQuestion(allStopwords, 'to go', 'meaning').correct, false)
    assert.equal(gradeQuestion(allStopwords, 'the', 'meaning').correct, false)
    assert.equal(
      gradeQuestion(mkItem('이다', ['To be'], ['ida']), 'to be', 'meaning').correct,
      true
    )
  })
  it('accepts a short core word from the meaning', () => {
    const r = gradeQuestion(mkItem('가다', ['To go'], ['gada']), 'go', 'meaning')
    assert.equal(r.correct, true)
  })
  it('rejects a different meaning', () => {
    assert.equal(gradeQuestion(item, 'blue', 'meaning').correct, false)
  })
  it('accepts any of several stored meanings', () => {
    const r = mkItem('것', ['A thing', 'an object'], ['geos'])
    assert.equal(gradeQuestion(r, 'thing', 'meaning').correct, true)
    assert.equal(gradeQuestion(r, 'object', 'meaning').correct, true)
    assert.equal(gradeQuestion(r, 'a thing', 'meaning').correct, true)
  })
})

describe('gradeCard - the person grades themselves (Check yourself)', () => {
  const item = mkItem('가다', ['To go', 'To leave'], ['gada'])

  it('counts "got it" as right for a meaning question, whatever was typed', () => {
    assert.equal(gradeCard(item, '', 'meaning', true).correct, true)
  })
  it('counts "not yet" as a miss for a reading question', () => {
    assert.equal(gradeCard(item, '', 'reading', false).correct, false)
  })
  it('lets the person override what typing would have decided', () => {
    // "to go" would be right if typed, but the person said not yet.
    assert.equal(gradeCard(item, 'to go', 'meaning', false).correct, false)
    assert.equal(gradeCard(item, 'zzz', 'meaning', true).correct, true)
  })
  it('still returns the expected answer for meaning and reading cards', () => {
    assert.equal(gradeCard(item, '', 'meaning', true).expectedDisplay, 'To go, To leave')
    assert.equal(gradeCard(item, '', 'reading', true).expectedDisplay, 'gada')
  })
  it('keeps grading a nothing-to-type card by the decision alone', () => {
    const bare = mkItem('ㄱ', [], [])
    assert.equal(gradeCard(bare, '', 'self-grade', true).correct, true)
    assert.equal(gradeCard(bare, '', 'self-grade', false).correct, false)
    assert.equal(gradeCard(bare, '', 'self-grade').correct, false)
  })
})

describe('gradeCard - typed answers still compare with the item', () => {
  const item = mkItem('가다', ['To go'], ['gada'])

  it('grades a typed meaning and reading when no decision is given', () => {
    assert.equal(gradeCard(item, 'to go', 'meaning').correct, true)
    assert.equal(gradeCard(item, 'zzz', 'reading').correct, false)
  })
})

describe('parseMeanings', () => {
  it('returns stored meanings', () => {
    assert.deepEqual(parseMeanings({ meanings: ['A thing', 'an object'] }), [
      'A thing',
      'an object',
    ])
  })
  it('returns [] for missing/null meanings', () => {
    assert.deepEqual(parseMeanings({}), [])
    assert.deepEqual(parseMeanings({ meanings: null }), [])
  })
})

describe('splitMeanings', () => {
  it('splits on numbered senses and semicolons', () => {
    const parts = splitMeanings('1. to be (in a place); to exist 2. to have')
    assert.deepEqual(parts, ['to be (in a place)', 'to exist', 'to have'])
  })
  it('handles comma separated lists', () => {
    assert.deepEqual(splitMeanings('way, method, number'), ['way', 'method', 'number'])
  })
  it('splits on "or" / "and" alternatives', () => {
    assert.deepEqual(splitMeanings('A thing or an object'), ['A thing', 'an object'])
  })
  it('splits the multi-sense example into discrete meanings', () => {
    assert.deepEqual(splitMeanings('A party, a troupe; a row, a line'), [
      'A party',
      'a troupe',
      'a row',
      'a line',
    ])
  })
  it('splits a complex mixed-separator meaning', () => {
    assert.deepEqual(
      splitMeanings('A Buddhist temple / bow; greeting / paragraph, passage; clause; verse'),
      ['A Buddhist temple', 'bow', 'greeting', 'paragraph', 'passage', 'clause', 'verse']
    )
  })
  it('deduplicates case-insensitively', () => {
    assert.deepEqual(splitMeanings('More and more'), ['More'])
  })
  it('handles empty/null meaning', () => {
    assert.deepEqual(splitMeanings(null), [])
    assert.deepEqual(splitMeanings(''), [])
  })
})

describe('normalize', () => {
  it('lowercases and strips punctuation/whitespace', () => {
    assert.equal(normalize('  In the Middle, now! '), 'inthemiddlenow')
  })
})
