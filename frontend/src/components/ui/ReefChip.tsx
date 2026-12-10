import type { ReactNode } from 'react'
import styled from 'styled-components'
import { font, paint, radius, text } from '../../styles/tokens'
import { CoralBud } from './CoralBud'

const Root = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px 5px 6px;
  border-radius: ${radius.pill};
  background: ${paint.sun};
  color: ${paint.ink};
  font: 800 ${text.overline} / 1 ${font.body};
`

/** The reef-word signature: a Sun pill with a coral bud. Sun is reserved for reef words. */
export function ReefChip({ children }: { children: ReactNode }) {
  return (
    <Root>
      <CoralBud />
      {children}
    </Root>
  )
}
