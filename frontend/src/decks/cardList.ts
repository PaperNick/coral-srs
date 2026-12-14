import type { CardChange, CardPreview, ChangedField } from '@shared/types'

/** How the characters of a card are shown: a tile sized to fit, or on the text line when long. */
export type GlyphSize = 'g1' | 'g2' | 'g3' | 'g5' | 'text'

/** One to five characters fit a tile (the text shrinks in steps); six or more move to the text. */
export function glyphSize(characters: string): GlyphSize {
  const length = [...characters].length
  if (length <= 1) {
    return 'g1'
  }
  if (length === 2) {
    return 'g2'
  }
  if (length === 3) {
    return 'g3'
  }
  return length <= 5 ? 'g5' : 'text'
}

/** "to go; to travel": the ways of saying a card means. */
export const joinMeanings = (meanings: readonly string[]): string => meanings.join('; ')

/** "tsuki · getsu": the ways of reading a card. */
export const joinReadings = (readings: readonly string[]): string => readings.join(' · ')

/** True when every word of `query` is in the card's characters, meanings or readings. */
export function matchesQuery(card: CardPreview, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    return true
  }
  const haystack = [card.characters, ...card.meanings, ...card.readings].join(' ').toLowerCase()
  return words.every(word => haystack.includes(word))
}

export const CHANGE_LABEL: Record<ChangedField, string> = {
  characters: 'Characters',
  type: 'Type',
  meanings: 'Meaning',
  readings: 'Reading',
  level: 'Level',
  audio: 'Audio',
}

/** An old or new value of a change, ready to show; audio says present/added/removed/replaced. */
export function changeValue(change: CardChange, side: 'before' | 'after'): string {
  const values = change[side]
  if (change.field === 'audio') {
    if (side === 'before') {
      return values.length > 0 ? 'present' : 'none'
    }
    if (values.length === 0) {
      return 'removed'
    }
    return change.before.length > 0 ? 'replaced' : 'added'
  }
  if (values.length === 0) {
    return 'none'
  }
  if (change.field === 'meanings') {
    return joinMeanings(values)
  }
  if (change.field === 'readings') {
    return joinReadings(values)
  }
  return values.join(' ')
}
