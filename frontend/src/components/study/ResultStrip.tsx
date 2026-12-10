import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { font, paint } from '../../styles/tokens'
import { IconBadge } from '../ui/IconBadge'
import { IconNotYet, IconRight } from '../ui/icons'

export type ResultTone = 'ok' | 'no' | 'shown'

const surfaceTone = (tone: ResultTone) => {
  if (tone === 'ok') {
    return css`
      background: ${paint.sea};
      color: ${paint.shell};
    `
  }
  if (tone === 'no') {
    return css`
      background: ${paint.peach};
      color: ${paint.ink};
    `
  }
  return css`
    background: var(--c-panel);
    color: var(--c-fg);
  `
}

const Root = styled.div<{ $tone: ResultTone }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  ${p => surfaceTone(p.$tone)}
`

const Texts = styled.div`
  flex: 1 1 calc(100% - 48px);
  min-width: 0;
`

const Say = styled.div`
  margin-bottom: 3px;
  font: 700 13px/1.25 ${font.body};
  opacity: 0.85;
`

const Answer = styled.div<{ $mono: boolean }>`
  font: 800 21px/1.2 ${p => (p.$mono ? font.mono : font.display)};
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
`

const MoreChip = styled.button<{ $tone: ResultTone }>`
  display: inline-flex;
  align-items: center;
  margin-left: 8px;
  padding: 4px 9px;
  border: 0;
  border-radius: 99px;
  background: ${p => (p.$tone === 'ok' ? paint.shell : 'var(--neutral-white)')};
  color: ${paint.ink};
  font: 800 12px/1 ${font.body};
  vertical-align: 3px;
  cursor: pointer;
  ${focusRing}
`

/** The "I was right" override, shown inside a Not-yet strip when the Mark Correct setting is on. */
export const StripAction = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  margin-left: 48px;
  padding: 0 10px;
  border: 2px dashed currentColor;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font: 800 13px/1 ${font.body};
  cursor: pointer;

  svg {
    width: 16px;
    height: 16px;
  }
  ${focusRing}
`

/**
 * `say` is the small caption above the answer; `more` renders "+N more";
 * `badge` overrides the check / not-yet icon.
 */
export interface ResultStripProps {
  tone: ResultTone
  say: string
  answer: ReactNode
  mono?: boolean
  more?: number
  onMore?: () => void
  icon?: ReactNode
  action?: ReactNode
}

/**
 * The result under an answer. It never repaints the card: Sea ✓ for right, Peach ↺ for
 * not yet, the card's own panel for "show me". The ANSWER is the headline; the label is a caption.
 */
export function ResultStrip({
  tone,
  say,
  answer,
  mono,
  more,
  onMore,
  icon,
  action,
}: ResultStripProps) {
  return (
    <Root $tone={tone} role="status">
      <IconBadge tone={tone === 'ok' ? 'inverse' : tone === 'no' ? 'notYet' : 'card'} size={36}>
        {icon ?? (tone === 'ok' ? <IconRight /> : <IconNotYet />)}
      </IconBadge>
      <Texts>
        <Say>{say}</Say>
        {answer ? (
          <Answer $mono={Boolean(mono)}>
            {answer}
            {more ? (
              <MoreChip type="button" $tone={tone} onClick={onMore}>
                +{more} more
              </MoreChip>
            ) : null}
          </Answer>
        ) : null}
      </Texts>
      {action}
    </Root>
  )
}
