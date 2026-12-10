import type { ReactNode } from 'react'
import styled from 'styled-components'
import { color, font, paint, radius, text } from '../../styles/tokens'

export type NoticeTone = 'info' | 'muted' | 'warn'

/**
 * `icon` is decorative; `role="status"` announces the message.
 */
export interface NoticeProps {
  icon?: ReactNode
  tone?: NoticeTone
  children: ReactNode
  live?: boolean
}

const TONES: Record<NoticeTone, { bg: string; fg: string }> = {
  info: { bg: color.water, fg: color.text },
  muted: { bg: color.panel, fg: color.textSecondary },
  warn: { bg: paint.peach, fg: paint.ink },
}

const Root = styled.div<{ $tone: NoticeTone }>`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: ${radius.lg};
  background: ${p => TONES[p.$tone].bg};
  color: ${p => TONES[p.$tone].fg};
  font: 700 ${text.caption} / 1.35 ${font.body};

  > svg {
    flex: none;
    width: 22px;
    height: 22px;
    color: ${p => (p.$tone === 'muted' ? color.text : 'inherit')};
  }
`

/** A calm one-line strip: "Time's up…", "Hangul seen cards have nothing to type…". */
export function Notice({ icon, tone = 'info', children, live = false }: NoticeProps) {
  return (
    <Root $tone={tone} role={live ? 'status' : undefined}>
      {icon}
      <span>{children}</span>
    </Root>
  )
}
