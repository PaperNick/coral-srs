import type { ReactNode } from 'react'
import styled from 'styled-components'
import { color, font, paint, text } from '../../styles/tokens'
import { IconBadge } from './IconBadge'
import type { BadgeTone } from './IconBadge'

export type StatTone = 'default' | 'due' | 'ok' | 'no' | 'reef'

export interface StatTileProps {
  value: ReactNode
  label: ReactNode
  /** `due` fills with Coral (do this now); `reef` fills with Sun (reef words only); `ok`/`no` tint the icon badge. */
  tone?: StatTone
  /** An icon (or short glyph such as "%") in a round badge. */
  icon?: ReactNode
  /** `left` is the compact tile (deck details); `center` is the summary card, icon on top. */
  layout?: 'left' | 'center'
}

const BADGE: Record<StatTone, BadgeTone> = {
  default: 'neutral',
  due: 'neutral',
  ok: 'ok',
  no: 'no',
  reef: 'reef',
}

const Root = styled.div<{ $tone: StatTone; $center: boolean }>`
  min-width: 0;
  border-radius: 16px;
  background: ${p => (p.$tone === 'due' ? paint.coral : p.$tone === 'reef' ? paint.sun : p.$center ? color.surface : color.panel)};
  color: ${p => (p.$tone === 'due' || p.$tone === 'reef' ? paint.ink : 'inherit')};
  ${p =>
    p.$center
      ? `padding: 12px 8px 11px; display: grid; justify-items: center; gap: 5px; text-align: center;`
      : `padding: 12px;`}

  b {
    display: block;
    font: 800 24px/1 ${font.display};
  }
  span.label {
    font: 700 ${p => (p.$center ? '12.5px' : text.overline)} / 1.3 ${font.body};
    color: ${p => (p.$tone === 'due' || p.$tone === 'reef' ? paint.ink : color.textSecondary)};
  }
`

/** A big number over a small label. Used for deck details (left) and every summary (center). */
export function StatTile({ value, label, tone = 'default', icon, layout = 'left' }: StatTileProps) {
  const center = layout === 'center'
  return (
    <Root $tone={tone} $center={center}>
      {icon != null && (
        <IconBadge tone={BADGE[tone]} size={28}>
          {icon}
        </IconBadge>
      )}
      <b>{value}</b>
      <span className="label">{label}</span>
    </Root>
  )
}
