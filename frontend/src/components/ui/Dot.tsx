import styled from 'styled-components'

/** A small round color marker (legends, step colors, "learning"). Color is any CSS color or token. */
export const Dot = styled.i<{ $color: string; $size?: number }>`
  display: inline-block;
  flex: none;
  width: ${p => p.$size ?? 10}px;
  height: ${p => p.$size ?? 10}px;
  border-radius: 50%;
  background: ${p => p.$color};
`
