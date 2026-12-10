import type { HTMLAttributes, ReactNode } from 'react'
import styled from 'styled-components'
import { color, font, paint, radius, text } from '../../styles/tokens'

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  /** `hot` (Coral) marks the smart-review deck; `reef` (Sun) is reserved for reef words; default is Foam water. */
  tone?: 'default' | 'hot' | 'reef'
  /** A small icon before the label, e.g. the eye on "Check yourself". */
  icon?: ReactNode
}

const Root = styled.span<{ $tone: 'default' | 'hot' | 'reef' }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border-radius: ${radius.pill};
  background: ${p => (p.$tone === 'hot' ? paint.coral : p.$tone === 'reef' ? paint.sun : color.water)};
  color: ${p => (p.$tone === 'default' ? color.text : paint.ink)};
  font: 800 ${text.overline} / 1 ${font.body};
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;

  svg {
    width: 12px;
    height: 12px;
  }
`

/** A small uppercase label, e.g. "Practice" or "Smart review". */
export function Chip({ tone = 'default', icon, children, ...rest }: ChipProps) {
  return (
    <Root $tone={tone} data-testid="chip" {...rest}>
      {icon}
      {children}
    </Root>
  )
}
