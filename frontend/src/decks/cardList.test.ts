import { describe, expect, it } from 'vitest'
import type { CardPreview } from '@shared/types'
import { changeValue, glyphSize, joinMeanings, joinReadings, matchesQuery } from './cardList'

const card = (characters: string, meanings: string[], readings: string[] = []): CardPreview => ({
  characters,
  meanings,
  readings,
  audio: null,
})

describe('glyphSize', () => {
  it('fits one to five characters in a tile and moves longer text out', () => {
    expect(glyphSize('日')).toBe('g1')
    expect(glyphSize('学校')).toBe('g2')
    expect(glyphSize('ありが')).toBe('g3')
    expect(glyphSize('ありがとう')).toBe('g5')
    expect(glyphSize('ありがとうご')).toBe('text')
    expect(glyphSize('Schmetterling')).toBe('text')
  })

  it('counts characters, not UTF-16 units', () => {
    expect(glyphSize('𠮷')).toBe('g1')
    expect(glyphSize('𠮷野家')).toBe('g3')
  })
})

describe('matchesQuery', () => {
  const school = card('学校', ['school', 'academy'], ['gakkou'])

  it('looks in the characters, meanings and readings, ignoring case', () => {
    expect(matchesQuery(school, '学')).toBe(true)
    expect(matchesQuery(school, 'ACADEMY')).toBe(true)
    expect(matchesQuery(school, 'gak')).toBe(true)
    expect(matchesQuery(school, 'river')).toBe(false)
  })

  it('needs every word, and matches everything when empty', () => {
    expect(matchesQuery(school, 'school gakkou')).toBe(true)
    expect(matchesQuery(school, 'school river')).toBe(false)
    expect(matchesQuery(school, '   ')).toBe(true)
  })
})

describe('showing values', () => {
  it('joins meanings and readings the way the lists show them', () => {
    expect(joinMeanings(['to go', 'to travel'])).toBe('to go; to travel')
    expect(joinReadings(['tsuki', 'getsu'])).toBe('tsuki · getsu')
  })

  it('says whether audio is there instead of showing a link', () => {
    const added = { field: 'audio' as const, before: [], after: ['https://x/a.mp3'] }
    const removed = { field: 'audio' as const, before: ['https://x/a.mp3'], after: [] }
    const replaced = {
      field: 'audio' as const,
      before: ['https://x/a.mp3'],
      after: ['https://x/b.mp3'],
    }

    expect(changeValue(added, 'before')).toBe('none')
    expect(changeValue(added, 'after')).toBe('added')
    expect(changeValue(removed, 'before')).toBe('present')
    expect(changeValue(removed, 'after')).toBe('removed')
    expect(changeValue(replaced, 'before')).toBe('present')
    expect(changeValue(replaced, 'after')).toBe('replaced')
    expect(
      changeValue({ field: 'meanings', before: ['day'], after: ['sun', 'day'] }, 'after')
    ).toBe('sun; day')
    expect(changeValue({ field: 'readings', before: [], after: [] }, 'before')).toBe('none')
  })
})
