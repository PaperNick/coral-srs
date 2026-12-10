import { NotFoundError } from './errors'
import { parseDuration, parseSrsColor, stepOrderProblem } from './srs'
import type {
  ResolvedSrsConfig,
  SrsStageChanges,
  SrsStagePatch,
  SrsStageRemoval,
  SrsStepsSaveRequest,
} from '../types'

const REMOVAL_ACTIONS = new Set<SrsStageRemoval['action']>(['move', 'burn', 'reset-new'])

export type StepsSavePlan = SrsStageChanges

/**
 * Check a whole "save steps" request against what is stored and turn it into writes. Nothing is
 * written before every rule holds, so a bad ladder never ends up half saved.
 */
export function planStepsSave(
  config: ResolvedSrsConfig,
  request: SrsStepsSaveRequest
): StepsSavePlan {
  if (!Array.isArray(request?.steps) || request.steps.length === 0) {
    throw new Error('A dataset needs at least one stage')
  }

  const stored = new Map(config.stages.map(stage => [stage.id, stage]))
  const seen = new Set<number>()
  let lastPosition = -1
  let seenNew = false

  const steps = request.steps.map(step => {
    const name = typeof step.name === 'string' ? step.name.trim() : ''
    if (!name) {
      throw new Error('Every step needs a name')
    }
    const interval = parseDuration(step.interval)
    const color = step.color === null ? null : parseSrsColor(step.color)

    if (step.id === undefined) {
      seenNew = true
      return { id: null, name, interval, color }
    }
    const current = stored.get(step.id)
    if (!current) {
      throw new NotFoundError(`SRS stage ${step.id} not found in dataset '${config.dataset}'`)
    }
    if (seen.has(step.id)) {
      throw new Error('A step is listed twice')
    }
    if (seenNew) {
      throw new Error('New steps go at the end')
    }
    if (current.position < lastPosition) {
      throw new Error('Steps cannot be reordered')
    }
    seen.add(step.id)
    lastPosition = current.position
    return { id: step.id, name, interval, color }
  })

  const problem = stepOrderProblem(steps)
  if (problem) {
    throw new Error(problem)
  }

  const remove = config.stages
    .filter(stage => !seen.has(stage.id))
    .map(stage => {
      const removal = request.removals?.[stage.id]
      if (!removal || !REMOVAL_ACTIONS.has(removal.action)) {
        throw new Error(`Say what happens to the words on "${stage.name}"`)
      }
      if (removal.action === 'move' && !seen.has(removal.targetStageId)) {
        throw new Error(`Words from "${stage.name}" can only move to a step that stays`)
      }
      return { id: stage.id, removal }
    })

  return {
    add: steps
      .filter(step => step.id === null)
      .map(step => ({ name: step.name, interval: step.interval, color: step.color ?? undefined })),
    update: steps.flatMap(step => {
      const current = step.id === null ? undefined : stored.get(step.id)
      if (!current) {
        return []
      }
      const patch: SrsStagePatch = {}
      if (step.name !== current.name) {
        patch.name = step.name
      }
      if (step.interval !== current.interval) {
        patch.interval = step.interval
      }
      if ((step.color ?? null) !== (current.color ?? null)) {
        patch.color = step.color ?? null
      }
      return Object.keys(patch).length > 0 ? [{ id: current.id, patch }] : []
    }),
    remove,
  }
}
