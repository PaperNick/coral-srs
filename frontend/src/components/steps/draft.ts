import type {
  ResolvedSrsConfig,
  SrsStage,
  SrsStageColor,
  SrsStageRemoval,
  SrsStepsSaveRequest,
} from '@shared/types'
import {
  intervalCode,
  intervalMs,
  nextInterval,
  sameInterval,
  toInterval,
  type Interval,
} from './interval'

/**
 * `key` is stable for React and the open row; `id` is null for a step added this session.
 */
export interface StepDraft {
  key: string
  id: number | null
  name: string
  interval: Interval
  color: SrsStageColor | null
}

/**
 * `removals` maps each removed stored step to what happens to its words.
 */
export interface StepsState {
  steps: StepDraft[]
  removals: Record<number, SrsStageRemoval>
  open: string | null
}

export type StepEdit = Partial<Pick<StepDraft, 'name' | 'interval' | 'color'>>

export type StepsAction =
  | { type: 'reset'; state: StepsState }
  | { type: 'toggle'; key: string }
  | { type: 'close' }
  | { type: 'edit'; key: string; edit: StepEdit }
  | { type: 'add'; step: StepDraft }
  | { type: 'discard'; key: string }
  | { type: 'remove'; id: number; removal: SrsStageRemoval }
  | { type: 'restore'; id: number }

export function initialSteps(config: ResolvedSrsConfig): StepsState {
  return {
    steps: config.stages.map(stage => ({
      key: `step-${stage.id}`,
      id: stage.id,
      name: stage.name,
      interval: toInterval(stage.interval),
      color: stage.color ?? null,
    })),
    removals: {},
    open: null,
  }
}

export function stepsReducer(state: StepsState, action: StepsAction): StepsState {
  switch (action.type) {
    case 'reset':
      return action.state
    case 'toggle':
      return { ...state, open: state.open === action.key ? null : action.key }
    case 'close':
      return { ...state, open: null }
    case 'edit':
      return {
        ...state,
        steps: state.steps.map(step =>
          step.key === action.key ? { ...step, ...action.edit } : step
        ),
      }
    case 'add':
      return { ...state, steps: [...state.steps, action.step], open: action.step.key }
    case 'discard':
      return {
        ...state,
        steps: state.steps.filter(step => step.key !== action.key),
        open: state.open === action.key ? null : state.open,
      }
    case 'remove':
      return { ...state, removals: { ...state.removals, [action.id]: action.removal }, open: null }
    case 'restore': {
      const removals = { ...state.removals }
      delete removals[action.id]
      return { ...state, removals }
    }
  }
}

export const isRemoved = (state: StepsState, step: StepDraft): boolean =>
  step.id !== null && state.removals[step.id] !== undefined

export const keptSteps = (state: StepsState): StepDraft[] =>
  state.steps.filter(step => !isRemoved(state, step))

const stepNumber = (state: StepsState, step: StepDraft): number => state.steps.indexOf(step) + 1

function stepBefore(state: StepsState, step: StepDraft): StepDraft | undefined {
  const kept = keptSteps(state)
  const index = kept.findIndex(candidate => candidate.key === step.key)
  return index > 0 ? kept[index - 1] : undefined
}

export function newStep(key: string, state: StepsState): StepDraft {
  const kept = keptSteps(state)
  const previous = kept[kept.length - 1]
  return {
    key,
    id: null,
    name: `Step ${kept.length + 1}`,
    interval: previous ? nextInterval(previous.interval) : { amount: 1, unit: 'days' },
    color: null,
  }
}

export function changedFields(stage: SrsStage, step: StepDraft): string[] {
  const fields: string[] = []
  if (step.name !== stage.name) {
    fields.push('name')
  }
  if (!sameInterval(step.interval, toInterval(stage.interval))) {
    fields.push('interval')
  }
  if (step.color !== (stage.color ?? null)) {
    fields.push('color')
  }
  return fields
}

/** The step-before interval while a new step still has its suggested interval, else null. */
export function suggestedStart(state: StepsState, step: StepDraft): Interval | null {
  if (step.id !== null) {
    return null
  }
  const previous = stepBefore(state, step)
  if (!previous || !sameInterval(step.interval, nextInterval(previous.interval))) {
    return null
  }
  return previous.interval
}

export const nameProblem = (step: StepDraft): string | null =>
  step.name.trim() ? null : 'Give this step a name.'

/** Kept steps that still need fixing: no name, or not waiting longer than the step before. */
export const problemCount = (state: StepsState): number =>
  keptSteps(state).filter(step => nameProblem(step) !== null || orderProblem(state, step) !== null)
    .length

/** The kept step before `step`, when `step` does not wait longer than it. */
export function orderProblem(
  state: StepsState,
  step: StepDraft
): { number: number; step: StepDraft } | null {
  const previous = stepBefore(state, step)
  if (!previous || intervalMs(step.interval) > intervalMs(previous.interval)) {
    return null
  }
  return { number: stepNumber(state, previous), step: previous }
}

function editedSteps(config: ResolvedSrsConfig, state: StepsState) {
  const stored = new Map(config.stages.map(stage => [stage.id, stage]))
  return keptSteps(state).flatMap(step => {
    if (step.id === null) {
      return []
    }
    const stage = stored.get(step.id)
    if (!stage) {
      return []
    }
    const fields = changedFields(stage, step)
    return fields.length > 0 ? [{ step, stage, fields }] : []
  })
}

export interface ChangeSummary {
  edited: number
  added: number
  removed: number
}

export function countChanges(config: ResolvedSrsConfig, state: StepsState): ChangeSummary {
  return {
    edited: editedSteps(config, state).length,
    added: state.steps.filter(step => step.id === null).length,
    removed: Object.keys(state.removals).length,
  }
}

export const totalChanges = (changes: ChangeSummary): number =>
  changes.edited + changes.added + changes.removed

/** The footer line: "No changes", "1 change" + "step 3 interval", "3 changes" + "1 removed, 1 edited, 1 new". */
export function describeChanges(
  config: ResolvedSrsConfig,
  state: StepsState
): { label: string; detail: string } {
  const changes = countChanges(config, state)
  const total = totalChanges(changes)
  if (total === 0) {
    return { label: 'No changes', detail: '' }
  }
  if (total > 1) {
    const parts: string[] = []
    if (changes.removed) {
      parts.push(`${changes.removed} removed`)
    }
    if (changes.edited) {
      parts.push(`${changes.edited} edited`)
    }
    if (changes.added) {
      parts.push(`${changes.added} new`)
    }
    return { label: `${total} changes`, detail: parts.join(', ') }
  }
  if (changes.added) {
    return { label: '1 change', detail: 'new step' }
  }
  const [edit] = editedSteps(config, state)
  if (edit) {
    return {
      label: '1 change',
      detail: `step ${stepNumber(state, edit.step)} ${edit.fields.join(', ')}`,
    }
  }
  const removed = state.steps.find(step => isRemoved(state, step))
  return { label: '1 change', detail: `step ${removed ? stepNumber(state, removed) : ''} removed` }
}

/** "Removed · 4 words move to step 3": what a removed step does to its words, in plain words. */
export function describeRemoval(state: StepsState, id: number, words: number): string {
  const removal = state.removals[id]
  if (!removal || words === 0) {
    return 'Removed'
  }
  const noun = words === 1 ? '1 word' : `${words} words`
  switch (removal.action) {
    case 'move': {
      const target = state.steps.findIndex(step => step.id === removal.targetStageId) + 1
      return `Removed · ${noun} ${words === 1 ? 'moves' : 'move'} to step ${target}`
    }
    case 'reef':
      return `Removed · ${noun} ${words === 1 ? 'becomes a reef word' : 'become reef words'}`
    case 'reset-new':
      return `Removed · ${noun} ${words === 1 ? 'starts' : 'start'} over`
  }
}

/** The whole ladder as it should be saved, with what happens to the words of each removed step. */
export function saveRequest(state: StepsState): SrsStepsSaveRequest {
  return {
    steps: keptSteps(state).map(step => ({
      ...(step.id !== null && { id: step.id }),
      name: step.name.trim(),
      interval: intervalCode(step.interval),
      color: step.color,
    })),
    removals: state.removals,
  }
}
