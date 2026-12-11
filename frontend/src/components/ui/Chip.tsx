import type { HTMLAttributes, ReactNode } from 'react'
import styled from 'styled-components'
import { color, font, paint, radius, text } from '../../styles/tokens'

export type ChipTone = 'default' | 'hot' | 'reef' | 'quiet'

/**
 * `hot` (Coral) marks the smart-review deck, `reef` (Sun) is reserved for reef words,
 * `quiet` is a calm panel label, and the default is Foam water.
 */
export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone
  icon?: ReactNode
}

const TONE_BACKGROUND: Record<ChipTone, string> = {
  default: color.water,
  hot: paint.coral,
  reef: paint.sun,
  quiet: color.panel,
}

const TONE_TEXT: Record<ChipTone, string> = {
  default: color.text,
  hot: paint.ink,
  reef: paint.ink,
  quiet: color.textSecondary,
}

const Root = styled.span<{ $tone: ChipTone }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border-radius: ${radius.pill};
  background: ${p => TONE_BACKGROUND[p.$tone]};
  color: ${p => TONE_TEXT[p.$tone]};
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
    <Root $tone={tone} data-testid="chip" data-tone={tone} {...rest}>
      {icon}
      {children}
    </Root>
  )
}
