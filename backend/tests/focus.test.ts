import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { askedKinds, offersFocus, resolveFocus } from '../../shared/domain'

describe('what a deck asks', () => {
  it('is whatever the JSON says, otherwise both', () => {
    assert.deepEqual(askedKinds(['reading']), ['reading'])
    assert.deepEqual(askedKinds(undefined), ['meaning', 'reading'])
    assert.deepEqual(askedKinds([]), ['meaning', 'reading'])
  })

  it('offers a choice only when it asks both', () => {
    assert.equal(offersFocus(undefined), true)
    assert.equal(offersFocus(['meaning', 'reading']), true)
    assert.equal(offersFocus(['reading']), false)
    assert.equal(offersFocus(['meaning']), false)
  })
})

describe('what to practice', () => {
  it("is the person's choice when the deck offers one, else both", () => {
    assert.equal(resolveFocus(undefined), 'both')
    assert.equal(resolveFocus(undefined, 'meaning'), 'meaning')
    assert.equal(resolveFocus(['meaning', 'reading'], 'reading'), 'reading')
  })

  it('is the only thing a deck asks, whatever was chosen', () => {
    assert.equal(resolveFocus(['reading'], 'meaning'), 'reading')
    assert.equal(resolveFocus(['meaning']), 'meaning')
  })
})
