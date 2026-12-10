import type { ReactNode } from 'react'
import styled from 'styled-components'
import type { SrsStageColor } from '@shared/types'
import { color, font } from '../../styles/tokens'
import { focusRing } from '../../styles/mixins'
import { SRS_STAGE_COLORS } from '@shared/domain'
import { stepPaints } from '../deck/stageColors'
import { Button } from '../ui/Button'
import { IconDelete, IconNotYet } from '../ui/icons'
import { Input } from '../ui/Input'
import { SegmentedControl, type SegmentOption } from '../ui/SegmentedControl'
import { Stepper } from '../ui/Stepper'
import { Swatches } from '../ui/Swatches'
import { describeInterval, type IntervalUnit } from './interval'
import type { StepDraft, StepEdit } from './draft'
import { CardBody } from './StepRail'

const UNITS: SegmentOption<IntervalUnit>[] = [
  { value: 'minutes', label: 'min' },
  { value: 'hours', label: 'hours' },
  { value: 'days', label: 'days' },
  { value: 'weeks', label: 'weeks' },
]

const SWATCH_OPTIONS = SRS_STAGE_COLORS.map(swatch => ({
  value: swatch,
  label: swatch.charAt(0).toUpperCase() + swatch.slice(1),
  ...stepPaints(swatch),
}))

const Label = styled.div`
  margin-bottom: 7px;
  color: ${color.textSecondary};
  font: 800 12px/1 ${font.body};
  letter-spacing: 0.1em;
  text-transform: uppercase;
`

const IntervalRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
`

const Preview = styled.p`
  margin: 8px 0 0;
  color: ${color.textSecondary};
  font: 600 15px/1.35 ${font.body};

  b {
    color: ${color.text};
  }
`

const Note = styled.p<{ $error?: boolean }>`
  display: flex;
  gap: 6px;
  align-items: flex-start;
  margin: 8px 0 0;
  color: ${p => (p.$error ? color.notYet : color.textSecondary)};
  font: ${p => (p.$error ? 700 : 600)} 14px/1.35 ${font.body};

  svg {
    flex: none;
    margin-top: 1px;
  }
`

const Foot = styled.div`
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
`

const DangerLink = styled.button`
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 8px 0;
  border: 0;
  background: transparent;
  color: ${color.notYet};
  font: 800 15px/1 ${font.body};
  cursor: pointer;

  &:disabled {
    color: ${color.textSecondary};
    cursor: default;
  }
  ${focusRing}
`

/**
 * `suggested` is true while a new step still has its suggested interval; `canDelete` is false for the last step.
 */
export interface StepFormProps {
  step: StepDraft
  nameError: string | null
  orderError: string | null
  startsAtSuggestion: boolean
  canDelete: boolean
  onChange: (edit: StepEdit) => void
  onDone: () => void
  onDelete: () => void
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  )
}

function deleteLabel(isNew: boolean, canDelete: boolean): string {
  if (!canDelete) {
    return 'Only step left'
  }
  return isNew ? 'Remove' : 'Delete step'
}

/** What opens inside a row: rename, change the interval, recolor, delete or remove. */
export function StepForm({
  step,
  nameError,
  orderError,
  startsAtSuggestion,
  canDelete,
  onChange,
  onDone,
  onDelete,
}: StepFormProps) {
  const isNew = step.id === null

  return (
    <CardBody>
      <Field label="Name">
        <Input
          aria-label="Step name"
          value={step.name}
          invalid={nameError !== null}
          placeholder="e.g. Deep"
          onChange={event => onChange({ name: event.target.value })}
        />
        {nameError && (
          <Note $error role="alert">
            <IconNotYet size={18} />
            {nameError}
          </Note>
        )}
      </Field>

      <Field label="Next review in">
        <IntervalRow>
          <Stepper
            label="Interval"
            value={step.interval.amount}
            onChange={amount => onChange({ interval: { ...step.interval, amount } })}
          />
          <SegmentedControl
            variant="pill"
            label="Interval unit"
            value={step.interval.unit}
            options={UNITS}
            onChange={unit => onChange({ interval: { ...step.interval, unit } })}
          />
        </IntervalRow>
        <Preview>
          {startsAtSuggestion ? (
            <>
              Starts at about <b>twice the step before</b>. Change it if you like.
            </>
          ) : (
            <>
              A word on this step comes back <b>{describeInterval(step.interval)}</b> after you
              answer it.
            </>
          )}
        </Preview>
        {orderError && (
          <Note $error role="alert">
            <IconNotYet size={18} />
            {orderError}
          </Note>
        )}
      </Field>

      <Field label="Color">
        <Swatches<SrsStageColor>
          label="Color"
          options={SWATCH_OPTIONS}
          value={step.color}
          onChange={next => onChange({ color: next })}
        />
      </Field>

      <Foot>
        <DangerLink type="button" disabled={!canDelete} onClick={onDelete}>
          <IconDelete size={18} />
          {deleteLabel(isNew, canDelete)}
        </DangerLink>
        <Button onClick={onDone}>Done</Button>
      </Foot>
    </CardBody>
  )
}
