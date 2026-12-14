import styled from 'styled-components'
import type { DatasetSummary } from '@shared/types'
import { color, font } from '../../styles/tokens'
import { IconNotYet } from '../ui/icons'
import { Loading } from '../ui/Loading'
import { Modal } from '../ui/Modal'
import { Notice } from '../ui/Notice'
import {
  changedFields,
  describeRemoval,
  isRemoved,
  nameProblem,
  orderProblem,
  suggestedStart,
  type StepDraft,
  type StepEdit,
  type StepsState,
} from './draft'
import { describeInterval } from './interval'
import { AddStepRow, ReefWordRow } from './RailEnds'
import { Rail } from './StepRail'
import type { MoveTarget } from './DeleteStepPanel'
import { StepRow, type DeletingInfo, type RowMode } from './StepRow'
import { StepsFooter } from './StepsFooter'
import { useStepsEditor, type PendingDelete } from './useStepsEditor'

interface ReviewStepsDialogProps {
  deck: DatasetSummary | null
  onClose: () => void
  onSaved: () => void
}

const Intro = styled.p`
  margin: -4px 0 16px;
  color: ${color.textSecondary};
  font: 500 15px/1.4 ${font.body};
`

const Errors = styled.div`
  margin-bottom: 12px;
`

function rowMode(state: StepsState, step: StepDraft, deleting: PendingDelete | null): RowMode {
  if (isRemoved(state, step)) {
    return 'removed'
  }
  if (deleting && deleting.id === step.id) {
    return 'deleting'
  }
  return state.open === step.key ? 'open' : 'idle'
}

/** Edit a deck's review steps on one timeline. Nothing is saved until Save. */
export function ReviewStepsDialog({ deck, onClose, onSaved }: ReviewStepsDialogProps) {
  const {
    config,
    state,
    deleting,
    error,
    busy,
    saved,
    kept,
    problems,
    changeCount,
    summary,
    edit,
    addStep,
    toggle,
    closeRow,
    keep,
    undo,
    remove,
    beginDelete,
    save,
  } = useStepsEditor(deck, onSaved)

  const wordsByStage = new Map(deck?.stages?.map(stage => [stage.id, stage.count]))
  const stored = new Map(config?.stages.map(stage => [stage.id, stage]))
  const numbers = new Map(state.steps.map((step, index) => [step.key, index + 1]))

  const rowFor = (step: StepDraft, index: number) => {
    const mode = rowMode(state, step, deleting)
    const stage = step.id === null ? undefined : stored.get(step.id)
    const order = orderProblem(state, step)
    const words = step.id === null ? 0 : (wordsByStage.get(step.id) ?? 0)
    const targets: MoveTarget[] = kept.flatMap(other => {
      if (other.id === null || other.id === step.id) {
        return []
      }
      const number = numbers.get(other.key) ?? 0
      return [
        {
          id: other.id,
          number,
          label: `${number} · ${other.name.trim() || 'Untitled step'} · ${describeInterval(other.interval)}`,
        },
      ]
    })
    const defaultTarget =
      targets.find(target => target.number > index + 1) ?? targets[targets.length - 1]

    let deletingInfo: DeletingInfo | null = null
    if (mode === 'deleting' && deleting && config) {
      deletingInfo = {
        learning: deleting.learning,
        due: deleting.due,
        restartsMissed: config.lapse.resetTo === deleting.id,
        targets,
        defaultTargetId: defaultTarget?.id,
        onKeep: keep,
        onDelete: removal => remove(deleting.id, removal),
      }
    }

    const suggested = suggestedStart(state, step)
    const form = {
      nameError: nameProblem(step),
      orderError: order
        ? `Must come back later than step ${order.number} (${describeInterval(order.step.interval)}).`
        : null,
      startsAfter: suggested ? describeInterval(suggested) : null,
      canDelete: kept.length > 1,
      onChange: (patch: StepEdit) => edit({ type: 'edit', key: step.key, edit: patch }),
      onDone: closeRow,
      onDelete: () => beginDelete(step),
    }

    return (
      <StepRow
        key={step.key}
        number={index + 1}
        step={step}
        mode={mode}
        words={words}
        edited={stage !== undefined && changedFields(stage, step).length > 0}
        removalNote={step.id === null ? '' : describeRemoval(state, step.id, words)}
        orderNote={order ? `needs to be later than step ${order.number}` : null}
        form={form}
        deleting={deletingInfo}
        onToggle={() => toggle(step.key)}
        onUndo={() => {
          if (step.id !== null) {
            undo(step.id)
          }
        }}
      />
    )
  }

  return (
    <Modal open={deck !== null} onClose={onClose} title="Review steps">
      <div aria-busy={busy}>
        {error && (
          <Errors>
            <Notice tone="warn" live icon={<IconNotYet size={22} />}>
              {error}
            </Notice>
          </Errors>
        )}
        {config && deck ? (
          <>
            <Intro>
              {deck.name} · each right answer moves a word one step down. Each step waits a bit
              longer.
            </Intro>
            <Rail>
              {state.steps.map(rowFor)}
              <AddStepRow disabled={busy} onAdd={addStep} />
              <ReefWordRow words={deck.reef ?? 0} />
            </Rail>
            <StepsFooter
              label={saved && changeCount === 0 ? 'Saved' : summary.label}
              detail={summary.detail}
              problems={problems}
              busy={busy}
              dirty={changeCount > 0}
              canSave={changeCount > 0 && problems === 0}
              onClose={onClose}
              onSave={save}
            />
          </>
        ) : (
          !error && <Loading label="Loading your steps…" />
        )}
      </div>
    </Modal>
  )
}
