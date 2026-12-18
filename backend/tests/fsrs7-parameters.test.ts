import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_PARAMETER_VERSION,
  DEFAULT_PARAMETERS,
  FSRS_VERSION,
} from '../../shared/fsrs7/defaultParameters'
import { PARAMETER_COUNT, parameterProblems, resolveWeights } from '../../shared/fsrs7/parameters'

function withValue(index: number, value: number): number[] {
  const copy = [...DEFAULT_PARAMETERS]
  copy[index] = value
  return copy
}

describe('FSRS-7 parameters', () => {
  it('ships 34 defaults that are all valid and cannot be changed', () => {
    assert.equal(PARAMETER_COUNT, 34)
    assert.equal(DEFAULT_PARAMETERS.length, 34)
    assert.deepEqual(parameterProblems(DEFAULT_PARAMETERS), [])
    assert.ok(Object.isFrozen(DEFAULT_PARAMETERS))
    assert.equal(FSRS_VERSION, 7)
    assert.equal(DEFAULT_PARAMETER_VERSION, 1)
  })

  it('rejects the wrong number of parameters with a single clear message', () => {
    assert.equal(parameterProblems([1, 2, 3]).length, 1)
    assert.match(parameterProblems([1, 2, 3])[0], /34 parameters, got 3/)
  })

  it('names the parameter that is out of range', () => {
    const problems = parameterProblems(withValue(4, 11))
    assert.equal(problems.length, 1)
    assert.match(problems[0], /Parameter 4 must be between 1 and 10/)
  })

  it('rejects numbers that are not finite', () => {
    assert.ok(parameterProblems(withValue(7, Number.NaN)).length > 0)
    assert.ok(parameterProblems(withValue(7, Number.POSITIVE_INFINITY)).length > 0)
  })

  it('requires the initial stabilities to be in order', () => {
    const problems = parameterProblems(withValue(1, 0.05))
    assert.ok(
      problems.some(problem => /Parameter 1 must not be smaller than parameter 0/.test(problem))
    )
  })

  it('requires the long recall anchor not to sit below the short one', () => {
    const values = withValue(25, 0.85)
    values[26] = 0.5
    assert.ok(
      parameterProblems(values).some(problem =>
        /Parameter 26 must not be smaller than parameter 25/.test(problem)
      )
    )
  })

  it('reports every problem at once', () => {
    const values = withValue(4, 11)
    values[0] = 60
    assert.ok(parameterProblems(values).length >= 2)
  })

  it('reads the array as named weights', () => {
    const weights = resolveWeights()
    assert.deepEqual(weights.initialStability, [0.1104, 2.2395, 3.9221, 11.7841])
    assert.equal(weights.difficulty.initialBase, 6.1686)
    assert.equal(weights.stabilityLong.growthScale, 1.9795)
    assert.equal(weights.stabilityLong.hardPenalty, 0.6398)
    assert.equal(weights.stabilityLong.easyBonus, 1.0)
    assert.equal(weights.stabilityShort.growthScale, 1.3207)
    assert.equal(weights.stabilityShort.easyBonus, 1.0869)
    assert.equal(weights.curve.shortDecayScale, 0.1567)
    assert.equal(weights.curve.longRecallAtStability, 0.9464)
    assert.equal(weights.curve.shortDecayStabilityExponent, 0.3048)
  })

  it('refuses to resolve invalid parameters', () => {
    assert.throws(() => resolveWeights(withValue(4, 11)), RangeError)
  })
})
