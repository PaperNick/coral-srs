import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DAY_MS, Rating } from '../../shared/fsrs7'
import {
  dueQueue,
  facetKinds,
  isRecalled,
  isReefWord,
  memoryBand,
  newFacet,
  ratingForTyped,
} from '../../shared/domain'
import type { StoredFacet } from '../../shared/storage/types'

const NOW = 1_000_000_000_000

/** A reviewed memory whose last interval was `intervalDays` and that is due at `dueAt`. */
function reviewed(
  itemId: number,
  kind: StoredFacet['kind'],
  intervalDays: number,
  overrides: Partial<StoredFacet> = {}
): StoredFacet {
  return {
    ...newFacet({ id: itemId, dataset: 'words' }, kind, NOW),
    reviewed_at: NOW - intervalDays * DAY_MS,
    due_at: NOW,
    stability_long: intervalDays,
    stability_short: intervalDays,
    difficulty: 5,
    reps: 1,
    ...overrides,
  }
}

describe('facetKinds', () => {
  const both = { meanings: ['go'], readings: ['ga'] }

  it('asks what the deck asks, where the word has something to ask about', () => {
    assert.deepEqual(facetKinds(both, undefined), ['meaning', 'reading'])
    assert.deepEqual(facetKinds(both, ['reading']), ['reading'])
    assert.deepEqual(facetKinds({ meanings: [], readings: ['ga'] }, undefined), ['reading'])
    assert.deepEqual(facetKinds({ meanings: ['go'], readings: [] }, ['meaning', 'reading']), [
      'meaning',
    ])
  })

  it('is one self-checked memory when there is nothing to type', () => {
    assert.deepEqual(facetKinds({ meanings: [], readings: [] }, undefined), ['self-grade'])
    assert.deepEqual(facetKinds({ meanings: ['go'], readings: [] }, ['reading']), ['self-grade'])
  })
})

describe('isReefWord', () => {
  const sixty = 60 * DAY_MS

  it('needs every memory to be scheduled at least reefAfter ahead', () => {
    assert.equal(isReefWord([reviewed(1, 'meaning', 60), reviewed(1, 'reading', 90)], sixty), true)
    assert.equal(isReefWord([reviewed(1, 'meaning', 60), reviewed(1, 'reading', 59)], sixty), false)
  })

  it('is not a reef word while a memory has never been reviewed, or has none', () => {
    assert.equal(
      isReefWord(
        [reviewed(1, 'meaning', 90), newFacet({ id: 1, dataset: 'w' }, 'reading', NOW)],
        sixty
      ),
      false
    )
    assert.equal(isReefWord([], sixty), false)
  })
})

describe('memoryBand', () => {
  const band = (days: number) => memoryBand([reviewed(1, 'reading', days)])

  it('sorts by the interval, with Rooted running up to the reef', () => {
    assert.equal(band(0.5), 'fresh')
    assert.equal(band(1), 'growing')
    assert.equal(band(6.9), 'growing')
    assert.equal(band(7), 'strong')
    assert.equal(band(29.9), 'strong')
    assert.equal(band(30), 'rooted')
    assert.equal(band(59), 'rooted')
  })

  it('puts a word in the band of its weakest memory', () => {
    assert.equal(memoryBand([reviewed(1, 'meaning', 40), reviewed(1, 'reading', 2)]), 'growing')
    assert.equal(
      memoryBand([reviewed(1, 'meaning', 40), newFacet({ id: 1, dataset: 'w' }, 'reading', NOW)]),
      'fresh'
    )
  })
})

describe('dueQueue', () => {
  it('leaves out what is not due yet', () => {
    const later = reviewed(1, 'meaning', 3, { due_at: NOW + 1 })
    assert.deepEqual(dueQueue([later], NOW), [])
  })

  it('asks only the weaker of two due memories of the same word', () => {
    const strong = reviewed(1, 'meaning', 20)
    const weak = reviewed(1, 'reading', 2)
    assert.deepEqual(dueQueue([strong, weak], NOW), [weak])
    assert.deepEqual(dueQueue([weak, strong], NOW), [weak])
  })

  it('asks a never-reviewed memory before a reviewed one, and meaning before reading on a tie', () => {
    const fresh = newFacet({ id: 1, dataset: 'w' }, 'reading', NOW)
    assert.deepEqual(dueQueue([reviewed(1, 'meaning', 5), fresh], NOW), [fresh])
    const meaning = newFacet({ id: 2, dataset: 'w' }, 'meaning', NOW)
    const reading = newFacet({ id: 2, dataset: 'w' }, 'reading', NOW)
    assert.deepEqual(dueQueue([reading, meaning], NOW), [meaning])
  })

  it('puts the longest overdue first, one memory per word', () => {
    const old = reviewed(2, 'meaning', 3, { due_at: NOW - 3000 })
    const newer = reviewed(1, 'meaning', 3, { due_at: NOW - 1000 })
    const sibling = reviewed(1, 'reading', 1, { due_at: NOW - 500 })
    assert.deepEqual(
      dueQueue([newer, sibling, old], NOW).map(facet => [facet.item_id, facet.kind]),
      [
        [2, 'meaning'],
        [1, 'reading'],
      ]
    )
  })
})

describe('ratings', () => {
  it('sends Got it or Not yet for a typed answer', () => {
    assert.equal(ratingForTyped(true), Rating.GotIt)
    assert.equal(ratingForTyped(false), Rating.NotYet)
  })

  it('counts only Not yet as a miss', () => {
    assert.equal(isRecalled(Rating.NotYet), false)
    for (const rating of [Rating.Hard, Rating.GotIt, Rating.Easy]) {
      assert.equal(isRecalled(rating), true)
    }
  })
})
