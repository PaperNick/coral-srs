import type { CSSProperties, ReactNode } from 'react'
import styled from 'styled-components'
import { color, font, paint, text } from '../../styles/tokens'
import { formatCount } from '../../format'
import { IconBadge } from './IconBadge'
import type { BadgeTone } from './IconBadge'

export type StatTone = 'default' | 'due' | 'ok' | 'no' | 'reef'

/**
 * `value` numbers are shortened (1.2k); `tone` colors the tile; `layout` picks deck-details or summary style.
 */
export interface StatTileProps {
  value: ReactNode
  label: ReactNode
  tone?: StatTone
  icon?: ReactNode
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
      ? `padding: 12px 8px 11px; display: grid; justify-items: center; gap: 5px; text-align: center; container-type: inline-size;`
      : `padding: 12px;`}

  b {
    display: block;
    font: 800 24px/1 ${font.display};
    white-space: nowrap;
  }
  span.label {
    font: 700 ${p => (p.$center ? '12.5px' : text.overline)} / 1.3 ${font.body};
    color: ${p => (p.$tone === 'due' || p.$tone === 'reef' ? paint.ink : color.textSecondary)};
  }
`

/** A rough width of one character of the big number, in em, for fitting long values in a tile. */
const CHAR_EM = 0.62

/**
 * A big number over a small label. Used for deck details (left) and every summary (center).
 * In a summary tile a long value ("16h 39m") shrinks to stay on one line instead of wrapping.
 */
export function StatTile({ value, label, tone = 'default', icon, layout = 'left' }: StatTileProps) {
  const center = layout === 'center'
  const shown = typeof value === 'number' ? formatCount(value) : value
  return (
    <Root $tone={tone} $center={center}>
      {icon != null && (
        <IconBadge tone={BADGE[tone]} size={28}>
          {icon}
        </IconBadge>
      )}
      <b style={center ? fitStyle(shown) : undefined}>{shown}</b>
      <span className="label">{label}</span>
    </Root>
  )
}

/** Shrinks the number from 24px so `chars` characters fit the tile's width, down to 12px. */
function fitStyle(value: ReactNode): CSSProperties | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return undefined
  }
  const chars = String(value).length
  return { fontSize: `clamp(12px, calc(100cqw / ${chars * CHAR_EM}), 24px)` }
}
