import { forwardRef } from 'react'
import type { InputHTMLAttributes } from 'react'
import styled from 'styled-components'
import { border, color, font, radius } from '../../styles/tokens'

/**
 * `invalid` shows the not-yet border; `mono` is for readings and intervals.
 */
export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
  mono?: boolean
}

const Root = styled.input<{ $invalid: boolean; $mono: boolean }>`
  width: 100%;
  height: 46px;
  padding: 0 12px;
  border: ${border.width} solid ${p => (p.$invalid ? color.notYet : color.border)};
  border-radius: ${radius.sm};
  background: ${color.bg};
  color: ${color.text};
  font: 700 17px/1 ${p => (p.$mono ? font.mono : font.body)};

  &:focus-visible {
    outline: 3px solid ${color.focus};
    outline-offset: 2px;
  }
  &::placeholder {
    color: ${color.textSecondary};
    font-weight: 600;
  }
`

/** A plain text field with the brand border. The study answer field has its own, see `AnswerField`. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid = false, mono = false, ...rest },
  ref
) {
  return (
    <Root ref={ref} $invalid={invalid} $mono={mono} aria-invalid={invalid || undefined} {...rest} />
  )
})
