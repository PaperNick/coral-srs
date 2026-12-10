import { Minus, Plus } from 'lucide-react'
import styled from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { border, color, font, radius, tapMin } from '../../styles/tokens'

export interface StepperProps {
  value: number
  onChange: (value: number) => void
  /** Accessible name of the whole control, e.g. "Interval". */
  label: string
  min?: number
  max?: number
}

const Root = styled.div`
  display: inline-grid;
  grid-template-columns: ${tapMin} 64px ${tapMin};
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

const Value = styled.output`
  display: grid;
  place-items: center;
  margin: 4px 0;
  border: ${border.width} solid ${color.border};
  border-radius: 8px;
  background: ${color.bg};
  font: 800 20px/1 ${font.display};
`

/** A − / + counter for a whole number. It cannot leave `min`..`max`, so the value is never invalid. */
export function Stepper({ value, onChange, label, min = 1, max = 999 }: StepperProps) {
  return (
    <Root role="group" aria-label={label}>
      <Button
        type="button"
        aria-label="Less"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus size={20} aria-hidden="true" />
      </Button>
      <Value aria-live="polite">{value}</Value>
      <Button
        type="button"
        aria-label="More"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus size={20} aria-hidden="true" />
      </Button>
    </Root>
  )
}
