import { describe, expect, it } from 'vitest'
import type { ResolvedSrsConfig } from '@shared/types'
import {
  atSuggestedInterval,
  describeChanges,
  describeRemoval,
  initialSteps,
  keptSteps,
  newStep,
  nameProblem,
  orderProblem,
  problemCount,
  saveRequest,
  stepsReducer,
  type StepsState,
} from './draft'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

const CONFIG: ResolvedSrsConfig = {
  dataset: 'words',
  version: 1,
  stages: [
    { id: 11, position: 0, name: 'One', interval: HOUR, color: 'purple' },
    { id: 12, position: 1, name: 'Two', interval: 4 * HOUR, color: 'purple' },
    { id: 13, position: 2, name: 'Three', interval: 8 * HOUR },
    { id: 14, position: 3, name: 'Four', interval: DAY, color: 'gold' },
  ],
  lapse: { resetTo: 11, delay: 600000 },
  labels: { new: 'New', burned: 'Burned' },
}

const start = (): StepsState => initialSteps(CONFIG)
const keyOf = (state: StepsState, id: number) => state.steps.find(step => step.id === id)!.key

describe('initialSteps', () => {
  it('lists the stored steps in order with readable intervals', () => {
    const state = start()
    expect(state.steps.map(step => step.name)).toEqual(['One', 'Two', 'Three', 'Four'])
    expect(state.steps[1].interval).toEqual({ amount: 4, unit: 'hours' })
    expect(state.steps[3].interval).toEqual({ amount: 1, unit: 'days' })
    expect(state.steps[2].color).toBeNull()
    expect(state.open).toBeNull()
  })
})

describe('stepsReducer', () => {
  it('opens one row at a time and closes it on a second tap', () => {
    let state = stepsReducer(start(), { type: 'toggle', key: 'step-11' })
    expect(state.open).toBe('step-11')
    state = stepsReducer(state, { type: 'toggle', key: 'step-12' })
    expect(state.open).toBe('step-12')
    state = stepsReducer(state, { type: 'toggle', key: 'step-12' })
    expect(state.open).toBeNull()
  })

  it('edits one step and leaves the others alone', () => {
    const state = stepsReducer(start(), { type: 'edit', key: 'step-12', edit: { name: 'Second' } })
    expect(state.steps.map(step => step.name)).toEqual(['One', 'Second', 'Three', 'Four'])
  })

  it('adds a step at the end and opens it, then discards it', () => {
    let state = start()
    const step = newStep('new-0', state)
    state = stepsReducer(state, { type: 'add', step })
    expect(state.steps).toHaveLength(5)
    expect(state.open).toBe('new-0')
    state = stepsReducer(state, { type: 'discard', key: 'new-0' })
    expect(state.steps).toHaveLength(4)
    expect(state.open).toBeNull()
  })

  it('removes a stored step with its words plan, and restores it', () => {
    let state = stepsReducer(start(), { type: 'remove', id: 12, removal: { action: 'burn' } })
    expect(state.removals[12]).toEqual({ action: 'burn' })
    expect(keptSteps(state).map(step => step.id)).toEqual([11, 13, 14])
    expect(state.steps).toHaveLength(4)
    state = stepsReducer(state, { type: 'restore', id: 12 })
    expect(state.removals).toEqual({})
  })
})

describe('reset', () => {
  it('swaps in a fresh state, for loading and after saving', () => {
    const dirty = stepsReducer(start(), { type: 'edit', key: 'step-12', edit: { name: 'Other' } })
    expect(stepsReducer(dirty, { type: 'reset', state: start() })).toEqual(start())
  })
})

describe('atSuggestedInterval', () => {
  it('is true for a new step until its interval is changed', () => {
    let state = start()
    state = stepsReducer(state, { type: 'add', step: newStep('new-0', state) })
    expect(atSuggestedInterval(state, state.steps[4])).toBe(true)
    state = stepsReducer(state, {
      type: 'edit',
      key: 'new-0',
      edit: { interval: { amount: 3, unit: 'days' } },
    })
    expect(atSuggestedInterval(state, state.steps[4])).toBe(false)
  })

  it('is false for a stored step', () => {
    expect(atSuggestedInterval(start(), start().steps[1])).toBe(false)
  })
})

describe('newStep', () => {
  it('is named by its rail number and starts at about twice the step before', () => {
    const step = newStep('new-0', start())
    expect(step.name).toBe('Step 5')
    expect(step.interval).toEqual({ amount: 2, unit: 'days' })
    expect(step.id).toBeNull()
    expect(step.color).toBeNull()
  })

  it('skips a removed last step when it looks for the step before', () => {
    const state = stepsReducer(start(), { type: 'remove', id: 14, removal: { action: 'burn' } })
    const step = newStep('new-0', state)
    expect(step.name).toBe('Step 4')
    expect(step.interval).toEqual({ amount: 16, unit: 'hours' })
  })
})

describe('problems', () => {
  it('asks for a name and counts the steps that still lack one', () => {
    let state = stepsReducer(start(), { type: 'edit', key: 'step-12', edit: { name: '  ' } })
    expect(nameProblem(state.steps[1])).toBe('Give this step a name.')
    expect(problemCount(state)).toBe(1)
    state = stepsReducer(state, { type: 'remove', id: 12, removal: { action: 'burn' } })
    expect(problemCount(state)).toBe(0)
  })

  it('flags a step that does not wait longer than the one before, and names that step', () => {
    const state = stepsReducer(start(), {
      type: 'edit',
      key: 'step-14',
      edit: { interval: { amount: 6, unit: 'hours' } },
    })
    const problem = orderProblem(state, state.steps[3])
    expect(problem?.number).toBe(3)
    expect(problem?.step.name).toBe('Three')
    expect(problemCount(state)).toBe(1)
  })

  it('flags an equal interval too', () => {
    const state = stepsReducer(start(), {
      type: 'edit',
      key: 'step-14',
      edit: { interval: { amount: 8, unit: 'hours' } },
    })
    expect(orderProblem(state, state.steps[3])?.number).toBe(3)
  })

  it('flags the later step when an earlier one is lengthened past it', () => {
    const state = stepsReducer(start(), {
      type: 'edit',
      key: 'step-12',
      edit: { interval: { amount: 10, unit: 'hours' } },
    })
    expect(orderProblem(state, state.steps[1])).toBeNull()
    expect(orderProblem(state, state.steps[2])?.number).toBe(2)
  })

  it('is fixed by lengthening the later step too, as a whole', () => {
    let state = stepsReducer(start(), {
      type: 'edit',
      key: 'step-12',
      edit: { interval: { amount: 10, unit: 'hours' } },
    })
    state = stepsReducer(state, {
      type: 'edit',
      key: 'step-13',
      edit: { interval: { amount: 12, unit: 'hours' } },
    })
    expect(problemCount(state)).toBe(0)
  })

  it('compares with the step before once a step in between is removed', () => {
    let state = stepsReducer(start(), {
      type: 'edit',
      key: 'step-14',
      edit: { interval: { amount: 2, unit: 'hours' } },
    })
    expect(orderProblem(state, state.steps[3])?.number).toBe(3)
    state = stepsReducer(state, { type: 'remove', id: 13, removal: { action: 'burn' } })
    state = stepsReducer(state, {
      type: 'edit',
      key: 'step-14',
      edit: { interval: { amount: 5, unit: 'hours' } },
    })
    expect(orderProblem(state, state.steps[3])).toBeNull()
  })

  it('stays quiet for the first step and for a longer interval', () => {
    const state = start()
    expect(orderProblem(state, state.steps[0])).toBeNull()
    expect(orderProblem(state, state.steps[3])).toBeNull()
  })
})

describe('describeChanges', () => {
  it('says there are no changes at first', () => {
    expect(describeChanges(CONFIG, start())).toEqual({ label: 'No changes', detail: '' })
  })

  it('names the one thing that changed', () => {
    const interval = stepsReducer(start(), {
      type: 'edit',
      key: 'step-13',
      edit: { interval: { amount: 12, unit: 'hours' } },
    })
    expect(describeChanges(CONFIG, interval)).toEqual({
      label: '1 change',
      detail: 'step 3 interval',
    })

    const both = stepsReducer(interval, { type: 'edit', key: 'step-13', edit: { name: 'Third' } })
    expect(describeChanges(CONFIG, both).detail).toBe('step 3 name, interval')

    const added = stepsReducer(start(), { type: 'add', step: newStep('new-0', start()) })
    expect(describeChanges(CONFIG, added)).toEqual({ label: '1 change', detail: 'new step' })

    const removed = stepsReducer(start(), { type: 'remove', id: 12, removal: { action: 'burn' } })
    expect(describeChanges(CONFIG, removed)).toEqual({
      label: '1 change',
      detail: 'step 2 removed',
    })
  })

  it('counts several changes by kind', () => {
    let state = stepsReducer(start(), { type: 'remove', id: 12, removal: { action: 'burn' } })
    state = stepsReducer(state, { type: 'edit', key: 'step-13', edit: { name: 'Third' } })
    state = stepsReducer(state, { type: 'add', step: newStep('new-0', state) })
    expect(describeChanges(CONFIG, state)).toEqual({
      label: '3 changes',
      detail: '1 removed, 1 edited, 1 new',
    })
  })

  it('does not count an edit that was changed back', () => {
    let state = stepsReducer(start(), { type: 'edit', key: 'step-12', edit: { name: 'Other' } })
    state = stepsReducer(state, { type: 'edit', key: 'step-12', edit: { name: 'Two' } })
    expect(describeChanges(CONFIG, state).label).toBe('No changes')
  })
})

describe('describeRemoval', () => {
  it('says what happens to the words in plain words', () => {
    const move = stepsReducer(start(), {
      type: 'remove',
      id: 12,
      removal: { action: 'move', targetStageId: 13 },
    })
    expect(describeRemoval(move, 12, 4)).toBe('Removed · 4 words move to step 3')
    expect(describeRemoval(move, 12, 1)).toBe('Removed · 1 word moves to step 3')
    expect(describeRemoval(move, 12, 0)).toBe('Removed')

    const burn = stepsReducer(start(), { type: 'remove', id: 12, removal: { action: 'burn' } })
    expect(describeRemoval(burn, 12, 4)).toBe('Removed · 4 words become reef words')

    const reset = stepsReducer(start(), {
      type: 'remove',
      id: 12,
      removal: { action: 'reset-new' },
    })
    expect(describeRemoval(reset, 12, 2)).toBe('Removed · 2 words start over')
  })
})

describe('saveRequest', () => {
  it('is the whole ladder in order, as the API reads it', () => {
    expect(saveRequest(start())).toEqual({
      steps: [
        { id: 11, name: 'One', interval: '1h', color: 'purple' },
        { id: 12, name: 'Two', interval: '4h', color: 'purple' },
        { id: 13, name: 'Three', interval: '8h', color: null },
        { id: 14, name: 'Four', interval: '1d', color: 'gold' },
      ],
      removals: {},
    })
  })

  it('carries edits, trimmed, and leaves the id off a new step', () => {
    let state = stepsReducer(start(), {
      type: 'edit',
      key: 'step-13',
      edit: { name: ' Third ', interval: { amount: 12, unit: 'hours' }, color: 'blue' },
    })
    state = stepsReducer(state, { type: 'add', step: newStep('new-0', state) })
    state = stepsReducer(state, { type: 'edit', key: 'new-0', edit: { color: 'teal' } })
    const { steps } = saveRequest(state)
    expect(steps[2]).toEqual({ id: 13, name: 'Third', interval: '12h', color: 'blue' })
    expect(steps[4]).toEqual({ name: 'Step 5', interval: '2d', color: 'teal' })
    expect('id' in steps[4]).toBe(false)
  })

  it('leaves a removed step out and says what happens to its words', () => {
    const state = stepsReducer(start(), {
      type: 'remove',
      id: 12,
      removal: { action: 'move', targetStageId: 13 },
    })
    const request = saveRequest(state)
    expect(request.steps.map(step => step.id)).toEqual([11, 13, 14])
    expect(request.removals).toEqual({ 12: { action: 'move', targetStageId: 13 } })
  })

  it('does not send the edits of a step that is going away', () => {
    let state = stepsReducer(start(), { type: 'edit', key: 'step-12', edit: { name: 'Gone' } })
    state = stepsReducer(state, { type: 'remove', id: 12, removal: { action: 'burn' } })
    expect(JSON.stringify(saveRequest(state).steps)).not.toContain('Gone')
  })
})
