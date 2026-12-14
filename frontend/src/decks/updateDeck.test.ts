import { describe, expect, it } from 'vitest'
import type { DeckUpdateSummary } from '@shared/types'
import {
  describeApplied,
  describeRemoval,
  isUpToDate,
  nothingToApply,
  updateRequest,
} from './updateDeck'
import type { LoadedDeck } from './loadDeck'

const summary = (patch: Partial<DeckUpdateSummary> = {}): DeckUpdateSummary => ({
  added: 0,
  changed: 0,
  dropped: 0,
  droppedWithProgress: 0,
  unchanged: 10,
  fromVersion: 2,
  toVersion: 2,
  available: false,

  ...patch,
})

describe('isUpToDate', () => {
  it('is true only when there are no card differences and no newer version', () => {
    expect(isUpToDate(summary())).toBe(true)
    expect(isUpToDate(summary({ dropped: 2 }))).toBe(false)
    expect(isUpToDate(summary({ toVersion: 3 }))).toBe(false)
    expect(isUpToDate(summary({ added: 1 }))).toBe(false)
  })
})

describe('nothingToApply', () => {
  it('is true only when no choice would change the deck', () => {
    expect(nothingToApply(summary(), 'keep')).toBe(true)
    expect(nothingToApply(summary({ dropped: 2 }), 'keep')).toBe(true)
    expect(nothingToApply(summary({ dropped: 2 }), 'remove')).toBe(false)
    expect(nothingToApply(summary({ added: 1 }), 'keep')).toBe(false)
    expect(nothingToApply(summary({ changed: 1 }), 'keep')).toBe(false)
    expect(nothingToApply(summary({ toVersion: 3 }), 'keep')).toBe(false)
  })
})

describe('describeApplied', () => {
  it('says what is waiting, corrected and kept', () => {
    expect(describeApplied(summary({ added: 14, changed: 3, dropped: 4 }), 'keep', false)).toBe(
      '14 cards are waiting in your next lesson. 3 were corrected. 4 old cards were kept.'
    )
  })

  it('uses singular forms, practice wording and removal', () => {
    expect(describeApplied(summary({ added: 1, changed: 1, dropped: 1 }), 'remove', true)).toBe(
      '1 card is ready to practice. 1 was corrected. 1 old card was removed.'
    )
  })

  it('names the version when only that moved', () => {
    expect(describeApplied(summary({ toVersion: 3 }), 'keep', false)).toBe('You are on version 3.')
  })
})

describe('updateRequest', () => {
  it('carries what the file declares and the choice made', () => {
    const loaded = {
      items: [],
      declared: { id: null, version: 3, description: 'New', glyph: '日' },
    } as unknown as LoadedDeck

    expect(updateRequest(loaded, { dropped: 'remove' })).toEqual({
      items: [],
      version: 3,
      description: 'New',
      glyph: '日',
      dropped: 'remove',
    })
  })
})

describe('describeRemoval', () => {
  it('says how many of the dropped cards have progress', () => {
    expect(describeRemoval(summary({ dropped: 4, droppedWithProgress: 2 }))).toBe(
      'Deletes the cards and your progress on them. 2 of the 4 have progress.'
    )
    expect(describeRemoval(summary({ dropped: 3, droppedWithProgress: 3 }))).toBe(
      'Deletes the cards and your progress on them. All of them have progress.'
    )
    expect(describeRemoval(summary({ dropped: 1, droppedWithProgress: 1 }))).toBe(
      'Deletes the card and your progress on it.'
    )
    expect(describeRemoval(summary({ dropped: 2, droppedWithProgress: 0 }))).toBe(
      'Deletes the cards. None of them has progress yet.'
    )
    expect(describeRemoval(summary({ dropped: 1, droppedWithProgress: 0 }))).toBe(
      'Deletes the card. It has no progress yet.'
    )
  })
})
