import type { SrsStageRemoval } from '@shared/types'
import { stepPaints } from '../deck/stageColors'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { IconDown, IconNext, IconUndo } from '../ui/icons'
import { DeleteStepPanel, type MoveTarget } from './DeleteStepPanel'
import type { StepDraft } from './draft'
import { describeInterval } from './interval'
import {
  Count,
  CardHead,
  HeadButton,
  RailRow,
  StepCard,
  StepName,
  StepNode,
  StepWhen,
  wordsLabel,
} from './StepRail'
import { StepForm, type StepFormProps } from './StepForm'

export type RowMode = 'idle' | 'open' | 'removed' | 'deleting'

export interface DeletingInfo {
  learning: number
  due: number
  targets: MoveTarget[]
  defaultTargetId: number | undefined
  restartsMissed: boolean
  onKeep: () => void
  onDelete: (removal: SrsStageRemoval) => void
}

/**
 * `removed` keeps a removed step's number; `problem` flags a step out of interval order.
 */
interface StepRowProps {
  number: number
  step: StepDraft
  mode: RowMode
  words: number
  edited: boolean
  removalNote: string
  orderNote: string | null
  form: Omit<StepFormProps, 'step'>
  deleting: DeletingInfo | null
  onToggle: () => void
  onUndo: () => void
}

function headText(props: StepRowProps): { title: string; when: string } {
  const { step, mode, edited, removalNote, orderNote, deleting } = props
  const name = step.name.trim() || 'Untitled step'
  if (mode === 'removed') {
    return { title: name, when: removalNote }
  }
  if (mode === 'deleting' && deleting) {
    return {
      title: `Delete “${name}”?`,
      when: `${wordsLabel(deleting.learning)} on this step (${deleting.due} due now). Where should they go?`,
    }
  }
  return {
    title: name,
    when: `Next review in ${describeInterval(step.interval)}${edited ? ' · edited' : ''}${orderNote ? ` · ${orderNote}` : ''}`,
  }
}

function nodeTone(mode: RowMode, step: StepDraft) {
  if (mode === 'removed') {
    return 'removed'
  }
  if (step.id === null) {
    return 'new'
  }
  return step.color ? 'filled' : 'plain'
}

/** One step on the rail: a sentence while closed, a form when open, a question when deleting. */
export function StepRow(props: StepRowProps) {
  const { number, step, mode, words, orderNote, form, deleting, onToggle, onUndo } = props
  const isNew = step.id === null
  const { title, when } = headText(props)
  const { light, dark } = stepPaints(step.color)
  const tone = nodeTone(mode, step)

  const text = (
    <div>
      <StepName $struck={mode === 'removed'} $danger={mode === 'deleting'}>
        {title}
        {isNew && mode !== 'deleting' && (
          <>
            {' '}
            <Chip tone="hot">New</Chip>
          </>
        )}
      </StepName>
      <StepWhen $danger={mode !== 'removed' && mode !== 'deleting' && orderNote !== null}>
        {when}
      </StepWhen>
    </div>
  )

  return (
    <RailRow>
      <StepNode tone={tone} number={number} light={light} dark={dark} />
      <StepCard $tone={mode === 'idle' ? 'idle' : mode}>
        {mode === 'removed' && (
          <CardHead>
            {text}
            <Button size="md" icon={<IconUndo size={16} />} onClick={onUndo}>
              Undo
            </Button>
            <span />
          </CardHead>
        )}
        {mode === 'deleting' && (
          <CardHead>
            {text}
            <span />
            <span />
          </CardHead>
        )}
        {(mode === 'idle' || mode === 'open') && (
          <HeadButton aria-expanded={mode === 'open'} onClick={onToggle}>
            {text}
            {isNew ? <span /> : <Count $has={words > 0}>{wordsLabel(words)}</Count>}
            {mode === 'open' ? <IconDown size={20} /> : <IconNext size={20} />}
          </HeadButton>
        )}
        {mode === 'open' && <StepForm step={step} {...form} />}
        {mode === 'deleting' && deleting && (
          <DeleteStepPanel
            targets={deleting.targets}
            defaultTargetId={deleting.defaultTargetId}
            restartsMissed={deleting.restartsMissed}
            onKeep={deleting.onKeep}
            onDelete={deleting.onDelete}
          />
        )}
      </StepCard>
    </RailRow>
  )
}
