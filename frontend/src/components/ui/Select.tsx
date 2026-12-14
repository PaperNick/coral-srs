import { forwardRef } from 'react'
import type { SelectHTMLAttributes } from 'react'
import styled from 'styled-components'
import { border, color, font, radius } from '../../styles/tokens'

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>

const Root = styled.select`
  width: 100%;
  height: 46px;
  padding: 0 10px;
  border: ${border.width} solid ${color.border};
  border-radius: ${radius.sm};
  background: ${color.bg};
  color: ${color.text};
  font: 700 17px/1 ${font.body};

  &:focus-visible {
    outline: 3px solid ${color.focus};
    outline-offset: 2px;
  }
`

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(props, ref) {
  return <Root ref={ref} {...props} />
})
