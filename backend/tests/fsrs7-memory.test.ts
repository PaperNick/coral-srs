import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { initialDifficulty, nextDifficulty } from '../../shared/fsrs7/difficulty'
import { resolveWeights } from '../../shared/fsrs7/parameters'
import { capShortAfterLapse, initialStability, nextStability } from '../../shared/fsrs7/stability'
import { Rating } from '../../shared/fsrs7/types'
import { assertClose } from './fsrs7-helpers'

const weights = resolveWeights()

describe('difficulty', () => {
  it('starts at the reference values and is clamped to 1 to 10', () => {
    const d = weights.difficulty
    assertClose(initialDifficulty(Rating.NotYet, d), 6.1686)
    assertClose(initialDifficulty(Rating.Hard, d), 5.261278312731786)
    assertClose(initialDifficulty(Rating.GotIt, d), 3.5307239812763354)
    // Unclamped this is 0.23, below the floor.
    assert.equal(initialDifficulty(Rating.Easy, d), 1)
  })

  it('rises after Not yet and Hard, falls after Easy, and barely moves on Got it', () => {
    const d = weights.difficulty
    assert.ok(nextDifficulty(5, Rating.NotYet, 0.9, d) > 5)
    assert.ok(nextDifficulty(5, Rating.Hard, 0.9, d) > 5)
    assert.ok(nextDifficulty(5, Rating.Easy, 0.9, d) < 5)
    assert.ok(Math.abs(nextDifficulty(5, Rating.GotIt, 0.9, d) - 5) < 0.1)
  })

  it('moves more for a lapse on a card that was well remembered', () => {
    const d = weights.difficulty
    assert.ok(nextDifficulty(5, Rating.NotYet, 0.99, d) > nextDifficulty(5, Rating.NotYet, 0.2, d))
  })

  it('never leaves the range, whatever the rating', () => {
    const d = weights.difficulty
    for (const rating of [Rating.NotYet, Rating.Hard, Rating.GotIt, Rating.Easy]) {
      for (const start of [1, 5, 10]) {
        const next = nextDifficulty(start, rating, 0.5, d)
        assert.ok(next >= 1 && next <= 10, `${rating} from ${start} gave ${next}`)
      }
    }
  })

  it('slows its rise near the top (linear damping)', () => {
    const d = weights.difficulty
    const riseFromMiddle = nextDifficulty(5, Rating.NotYet, 0.9, d) - 5
    const riseFromTop = nextDifficulty(9, Rating.NotYet, 0.9, d) - 9
    assert.ok(riseFromTop < riseFromMiddle)
  })
})

describe('stability', () => {
  it('starts from the first-review parameters, with the short term at 80%', () => {
    const gotIt = initialStability(Rating.GotIt, weights)
    assertClose(gotIt.long, 3.9221)
    assertClose(gotIt.short, 3.13768)
    assertClose(initialStability(Rating.Easy, weights).long, 11.7841)
    assertClose(initialStability(Rating.NotYet, weights).long, 0.1104)
  })

  it('grows after a pass, and more the later the review', () => {
    const w = weights.stabilityLong
    const onTime = nextStability(10, 5, 0.95, Rating.GotIt, w)
    const late = nextStability(10, 5, 0.7, Rating.GotIt, w)
    assert.ok(onTime > 10)
    assert.ok(late > onTime)
  })

  it('grows less for a harder card', () => {
    const w = weights.stabilityLong
    assert.ok(
      nextStability(10, 2, 0.9, Rating.GotIt, w) > nextStability(10, 9, 0.9, Rating.GotIt, w)
    )
  })

  it('never ranks Hard above Got it or Got it above Easy', () => {
    for (const w of [weights.stabilityLong, weights.stabilityShort]) {
      const hard = nextStability(10, 5, 0.85, Rating.Hard, w)
      const gotIt = nextStability(10, 5, 0.85, Rating.GotIt, w)
      const easy = nextStability(10, 5, 0.85, Rating.Easy, w)
      assert.ok(hard <= gotIt && gotIt <= easy, `${hard} ${gotIt} ${easy}`)
    }
  })

  it('never grows after Not yet, and never drops below the lapse value after a pass', () => {
    const w = weights.stabilityLong
    for (const recall of [0.3, 0.7, 0.95]) {
      assert.ok(nextStability(10, 5, recall, Rating.NotYet, w) <= 10)
      assert.ok(
        nextStability(10, 5, recall, Rating.Hard, w) >=
          nextStability(10, 5, recall, Rating.NotYet, w)
      )
    }
  })

  it('stays within the stability limits', () => {
    const w = weights.stabilityLong
    const huge = nextStability(36_000, 1, 0.1, Rating.Easy, w)
    const tiny = nextStability(0.0001, 10, 0.99, Rating.NotYet, w)
    assert.ok(huge <= 36_500)
    assert.ok(tiny >= 0.01)
  })

  it('caps the short term at 80% of the long term after a lapse', () => {
    assertClose(capShortAfterLapse(50, 10), 8)
    assertClose(capShortAfterLapse(5, 10), 5)
  })
})
