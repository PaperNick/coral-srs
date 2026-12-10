import type { ReactNode } from 'react'
import styled from 'styled-components'
import { color, paint } from '../../styles/tokens'

export type BadgeTone = 'neutral' | 'ok' | 'no' | 'notYet' | 'reef' | 'inverse' | 'card'

const TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: color.panel, fg: color.textSecondary },
  ok: { bg: color.correct, fg: color.textInverse },
  no: { bg: paint.peach, fg: paint.ink },
  /** Clay badge: for use ON a Peach surface (the Not-yet strip), where a Peach badge would vanish. */
  notYet: { bg: paint.clay, fg: paint.shell },
  reef: { bg: color.surface, fg: paint.ink },
  inverse: { bg: paint.shell, fg: paint.sea },
  /** Takes the study card's own tag colors (`--c-tag-bg`), so it reads on every card variant. */
  card: { bg: 'var(--c-tag-bg)', fg: 'var(--c-tag-fg)' },
}

const Root = styled.span<{ $tone: BadgeTone; $size: number }>`
  display: grid;
  place-items: center;
  flex: none;
  width: ${p => p.$size}px;
  height: ${p => p.$size}px;
  border-radius: 50%;
  background: ${p => TONES[p.$tone].bg};
  color: ${p => TONES[p.$tone].fg};
  font: 800 ${p => Math.round(p.$size * 0.46)}px / 1 var(--font-body);

  svg {
    width: ${p => Math.round(p.$size * 0.55)}px;
    height: ${p => Math.round(p.$size * 0.55)}px;
  }
`

/**
 * `children` is a decorative icon or a short glyph such as "%".
 */
export interface IconBadgeProps {
  children: ReactNode
  tone?: BadgeTone
  size?: number
  className?: string
}

/** A round badge holding one icon: result strips, stat cards, toasts. Always pair color with the icon. */
export function IconBadge({ children, tone = 'neutral', size = 32, className }: IconBadgeProps) {
  return (
    <Root $tone={tone} $size={size} className={className} aria-hidden="true">
      {children}
    </Root>
  )
}
