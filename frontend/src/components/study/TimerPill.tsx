import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, font, paint } from '../../styles/tokens'
import { formatClock } from '../../format'
import { timerLabel } from '../../timer'
import type { TimerState } from '../../timer'
import { IconPause, IconTime } from '../ui/icons'

const Pill = styled.button<{ $state: TimerState }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 12px 0 9px;
  border: 0;
  border-radius: 99px;
  font: 800 16px/1 ${font.display};
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  background: ${color.surface};
  color: ${color.text};

  &:disabled {
    cursor: default;
  }
  svg {
    width: 18px;
    height: 18px;
    color: ${color.textSecondary};
  }
  ${p =>
    p.$state === 'low' &&
    css`
      background: ${paint.coral};
      color: ${paint.ink};
      svg {
        color: ${paint.ink};
      }
    `}
  ${p =>
    p.$state === 'paused' &&
    css`
      background: ${color.water};
    `}
  ${p =>
    p.$state === 'up' &&
    css`
      background: ${color.panel};
      color: ${color.textSecondary};
    `}
  ${focusRing}
`

/**
 * `seconds` left; `onToggle` pauses or resumes until time is up.
 */
export interface TimerPillProps {
  seconds: number
  state: TimerState
  onToggle?: () => void
}

/**
 * The session countdown: a clock and mm:ss. Color is never the only signal; the numbers and the
 * pause icon say it too.
 */
export function TimerPill({ seconds, state, onToggle }: TimerPillProps) {
  return (
    <Pill
      type="button"
      $state={state}
      disabled={!onToggle}
      onClick={onToggle}
      aria-label={timerLabel(state, seconds)}
    >
      {state === 'paused' ? <IconPause /> : <IconTime />}
      {formatClock(seconds)}
    </Pill>
  )
}
