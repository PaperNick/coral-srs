import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { NotFoundError, planStepsSave, stepOrderProblem } from '../../shared/domain'
import type { ResolvedSrsConfig, SrsStepsSaveRequest } from '../../shared/types'

const HOUR = 60 * 60 * 1000

const CONFIG: ResolvedSrsConfig = {
  dataset: 'words',
  version: 1,
  stages: [
    { id: 11, position: 0, name: 'One', interval: HOUR, color: 'purple' },
    { id: 12, position: 1, name: 'Two', interval: 4 * HOUR },
    { id: 13, position: 2, name: 'Three', interval: 8 * HOUR, color: 'gold' },
  ],
  lapse: { resetTo: 11, delay: 600000 },
  labels: { new: 'New', burned: 'Burned' },
}

/** The ladder exactly as stored, in the shorthand the API reads. */
const SAME: SrsStepsSaveRequest = {
  steps: [
    { id: 11, name: 'One', interval: '1h', color: 'purple' },
    { id: 12, name: 'Two', interval: '4h' },
    { id: 13, name: 'Three', interval: '8h', color: 'gold' },
  ],
}

const plan = (request: SrsStepsSaveRequest) => planStepsSave(CONFIG, request)

describe('stepOrderProblem', () => {
  it('is fine when every step waits longer than the one before', () => {
    assert.equal(stepOrderProblem([]), null)
    assert.equal(stepOrderProblem([{ name: 'A', interval: 1 }]), null)
    assert.equal(
      stepOrderProblem([
        { name: 'A', interval: 1 },
        { name: 'B', interval: 2 },
      ]),
      null
    )
  })

  it('names the first step that comes back no later than the one before it', () => {
    assert.equal(
      stepOrderProblem([
        { name: 'A', interval: 5 },
        { name: 'B', interval: 9 },
        { name: 'C', interval: 7 },
      ]),
      'Step 3 "C" must come back later than step 2 "B".'
    )
    assert.match(
      stepOrderProblem([
        { name: 'A', interval: 5 },
        { name: 'B', interval: 5 },
      ])!,
      /Step 2 "B" must come back later than step 1 "A"/
    )
  })
})

describe('planStepsSave', () => {
  it('plans nothing for the ladder as it is', () => {
    assert.deepEqual(plan(SAME), { add: [], update: [], remove: [] })
  })

  it('plans only the fields that changed', () => {
    const request = structuredClone(SAME)
    request.steps[1] = { id: 12, name: ' Second ', interval: '5h' }
    request.steps[2] = { id: 13, name: 'Three', interval: '8h', color: null }
    assert.deepEqual(plan(request).update, [
      { id: 12, patch: { name: 'Second', interval: 5 * HOUR } },
      { id: 13, patch: { color: null } },
    ])
  })

  it('plans new steps in order, with their color only when they have one', () => {
    const request = {
      steps: [
        ...SAME.steps,
        { name: 'Four', interval: '1d', color: 'blue' as const },
        { name: 'Five', interval: '2d' },
      ],
    }
    assert.deepEqual(plan(request).add, [
      { name: 'Four', interval: 24 * HOUR, color: 'blue' },
      { name: 'Five', interval: 48 * HOUR, color: undefined },
    ])
  })

  it('plans a removal with what happens to the words', () => {
    const request: SrsStepsSaveRequest = {
      steps: SAME.steps.slice(1),
      removals: { 11: { action: 'move', targetStageId: 12 } },
    }
    assert.deepEqual(plan(request).remove, [
      { id: 11, removal: { action: 'move', targetStageId: 12 } },
    ])
  })

  it('accepts a ladder that is only valid as a whole', () => {
    const request = {
      steps: [
        { id: 11, name: 'One', interval: '5h' },
        { id: 12, name: 'Two', interval: '9h' },
        { id: 13, name: 'Three', interval: '12h', color: 'gold' as const },
      ],
    }
    assert.equal(plan(request).update.length, 3)
  })
})

describe('planStepsSave rejects', () => {
  const bad = (request: SrsStepsSaveRequest, message: RegExp | typeof NotFoundError) =>
    assert.throws(() => plan(request), message)

  it('an empty ladder or one without names', () => {
    bad({ steps: [] }, /at least one stage/)
    bad({ steps: [{ id: 11, name: '  ', interval: '1h' }] }, /needs a name/)
  })

  it('an interval that cannot be read', () => {
    bad({ steps: [{ id: 11, name: 'One', interval: 'soon' }] }, /Invalid SRS interval/)
  })

  it('steps that do not wait longer than the one before', () => {
    const equal = structuredClone(SAME)
    equal.steps[1].interval = '1h'
    bad(equal, /Step 2 "Two" must come back later than step 1 "One"/)

    const shorter = structuredClone(SAME)
    shorter.steps[2].interval = '2h'
    bad(shorter, /Step 3 "Three" must come back later than step 2 "Two"/)
  })

  it('an unknown step, a step listed twice, a new step in the middle, or a reorder', () => {
    bad({ steps: [{ id: 99, name: 'Ghost', interval: '1h' }] }, NotFoundError)
    bad(
      {
        steps: [
          { id: 11, name: 'One', interval: '1h' },
          { id: 11, name: 'One', interval: '2h' },
        ],
      },
      /listed twice/
    )
    bad(
      {
        steps: [
          { name: 'Early', interval: '10m' },
          { id: 11, name: 'One', interval: '1h' },
        ],
      },
      /New steps go at the end/
    )
    bad(
      {
        steps: [
          { id: 12, name: 'Two', interval: '4h' },
          { id: 11, name: 'One', interval: '5h' },
        ],
        removals: { 13: { action: 'burn' } },
      },
      /cannot be reordered/
    )
  })

  it('a left-out step with no plan for its words, or a plan that points nowhere', () => {
    const left = { steps: SAME.steps.slice(1) }
    bad(left, /Say what happens to the words on "One"/)
    bad({ ...left, removals: { 11: { action: 'delete' } } } as never, /Say what happens/)
    bad(
      { ...left, removals: { 11: { action: 'move', targetStageId: 99 } } },
      /can only move to a step that stays/
    )
    bad(
      {
        steps: [{ id: 13, name: 'Three', interval: '8h' }],
        removals: {
          11: { action: 'move', targetStageId: 12 },
          12: { action: 'burn' },
        },
      },
      /can only move to a step that stays/
    )
  })
})
