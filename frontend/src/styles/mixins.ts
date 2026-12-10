import { css } from 'styled-components'
import { color } from './tokens'

export const focusRing = css`
  &:focus-visible {
    outline: 3px solid ${color.focus};
    outline-offset: 2px;
  }
`
