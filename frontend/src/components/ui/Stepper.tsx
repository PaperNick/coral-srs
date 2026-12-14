import { Minus, Plus } from 'lucide-react'
import { useState, type ChangeEvent, type KeyboardEvent } from 'react'
import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { border, color, font, paint, radius, tapMin } from '../../styles/tokens'

/** `step` jumps to the next multiple; `disabled` keeps the value visible but dimmed. */
export interface StepperProps {
  value: number
  onChange: (value: number) => void
  label: string
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  editable?: boolean
}

const Root = styled.div<{ $wide: boolean }>`
  display: inline-grid;
  grid-template-columns: ${tapMin} ${p => (p.$wide ? '76px' : '64px')} ${tapMin};
  height: 46px;
  overflow: hidden;
  border-radius: ${radius.md};
  background: ${color.panel};
`

const Button = styled.button`
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  color: ${color.text};
  cursor: pointer;

  &:disabled {
    cursor: default;
    opacity: 0.45;
  }
  ${focusRing}
`

const fieldSurface = css`
  width: 100%;
  min-width: 0;
  margin: 4px 0;
  border: ${border.width} solid ${color.border};
  border-radius: 8px;
  background: ${color.bg};
  color: ${color.text};
  text-align: center;
  font: 800 20px/1 ${font.display};
`

const Value = styled.output<{ $dimmed: boolean }>`
  ${fieldSurface}
  display: grid;
  place-items: center;
  opacity: ${p => (p.$dimmed ? 0.45 : 1)};
`

const Field = styled.input`
  ${fieldSurface}
  padding: 0;
  appearance: textfield;

  &:focus {
    border-color: ${paint.coral};
  }
  ${focusRing}
`

/**
 * A − / + counter for a whole number. It cannot leave `min`..`max`, so the value is never invalid.
 * When `editable`, the number is also a field: in-range input applies as you type, values above
 * `max` settle on `max`, and an empty or zero field goes back to the last number on blur.
 */
export function Stepper({
  value,
  onChange,
  label,
  min = 1,
  max = 999,
  step = 1,
  disabled = false,
  editable = false,
}: StepperProps) {
  // What is typed while the field has focus; null shows the current value.
  const [typed, setTyped] = useState<string | null>(null)

  const less = () => onChange(Math.max(min, (Math.ceil(value / step) - 1) * step))
  const more = () => onChange(Math.min(max, (Math.floor(value / step) + 1) * step))

  const type = (event: ChangeEvent<HTMLInputElement>) => {
    const digits = event.target.value.replace(/\D/g, '')
    if (digits === '') {
      setTyped('')
      return
    }
    const amount = Math.min(max, Number(digits))
    setTyped(String(amount))
    if (amount >= min) {
      onChange(amount)
    }
  }

  const nudge = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
      return
    }
    event.preventDefault()
    setTyped(null)
    if (event.key === 'ArrowUp') {
      more()
    } else {
      less()
    }
  }

  return (
    <Root role="group" aria-label={label} aria-disabled={disabled || undefined} $wide={editable}>
      <Button type="button" aria-label="Less" disabled={disabled || value <= min} onClick={less}>
        <Minus size={20} aria-hidden="true" />
      </Button>
      {editable ? (
        <Field
          type="text"
          inputMode="numeric"
          aria-label="Amount"
          disabled={disabled}
          value={typed ?? String(value)}
          onChange={type}
          onKeyDown={nudge}
          onFocus={event => event.target.select()}
          onBlur={() => setTyped(null)}
        />
      ) : (
        <Value aria-live="polite" $dimmed={disabled}>
          {value}
        </Value>
      )}
      <Button type="button" aria-label="More" disabled={disabled || value >= max} onClick={more}>
        <Plus size={20} aria-hidden="true" />
      </Button>
    </Root>
  )
}
