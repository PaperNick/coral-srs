import { describe, expect, it } from 'vitest'
import { DASHBOARD, parseRoute, routeTitle, routeToHash } from './route'

describe('parseRoute', () => {
  it('treats empty and unknown hashes as the dashboard', () => {
    expect(parseRoute('')).toEqual(DASHBOARD)
    expect(parseRoute('#/')).toEqual(DASHBOARD)
    expect(parseRoute('#/nope')).toEqual(DASHBOARD)
    expect(parseRoute('#/review')).toEqual(DASHBOARD)
  })

  it('parses sessions and practice', () => {
    expect(parseRoute('#/review/words')).toEqual({
      name: 'session',
      mode: 'review',
      dataset: 'words',
    })
    expect(parseRoute('#/lesson/korean-words-6000')).toEqual({
      name: 'session',
      mode: 'lesson',
      dataset: 'korean-words-6000',
    })
    expect(parseRoute('#/practice/hangul')).toEqual({ name: 'practice', dataset: 'hangul' })
  })

  it('round-trips ids that need encoding', () => {
    const route = { name: 'practice', dataset: 'my deck/ü' } as const
    expect(parseRoute(routeToHash(route))).toEqual(route)
  })

  it('keeps a malformed escape sequence instead of throwing', () => {
    expect(parseRoute('#/review/%E0%A4%A')).toEqual({
      name: 'session',
      mode: 'review',
      dataset: '%E0%A4%A',
    })
  })
})

describe('routeTitle', () => {
  it('names the screen and the deck', () => {
    expect(routeTitle(DASHBOARD)).toBe('Coral SRS')
    expect(routeTitle({ name: 'session', mode: 'review', dataset: 'w' }, 'Korean Words')).toBe(
      'Review · Korean Words · Coral SRS'
    )
    expect(routeTitle({ name: 'practice', dataset: 'h' })).toBe('Practice · Coral SRS')
  })

  it('says so when the deck does not exist', () => {
    expect(routeTitle({ name: 'session', mode: 'review', dataset: 'x' }, undefined, true)).toBe(
      'Deck not found · Coral SRS'
    )
  })
})
