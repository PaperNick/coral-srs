import type { HTMLAttributes } from 'react'
import styled from 'styled-components'
import { color, font, paint, radius, text } from '../../styles/tokens'

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  /** `hot` (Coral) marks the smart-review deck; `reef` (Sun) is reserved for reef words; default is Foam water. */
  tone?: 'default' | 'hot' | 'reef'
}

const Root = styled.span<{ $tone: 'default' | 'hot' | 'reef' }>`
  display: inline-block;
  padding: 5px 9px;
  border-radius: ${radius.pill};
  background: ${p => (p.$tone === 'hot' ? paint.coral : p.$tone === 'reef' ? paint.sun : color.water)};
  color: ${p => (p.$tone === 'default' ? color.text : paint.ink)};
  font: 800 ${text.overline} / 1 ${font.body};
  letter-spacing: 0.06em;
  text-transform: uppercase;
`

/** A small uppercase label, e.g. "Practice" or "Smart review". */
export function Chip({ tone = 'default', ...rest }: ChipProps) {
  return <Root $tone={tone} data-testid="chip" {...rest} />
}
