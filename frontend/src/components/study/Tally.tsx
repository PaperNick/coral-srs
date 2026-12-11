import styled, { css } from 'styled-components'
import { formatClock } from '../../format'
import { focusRing } from '../../styles/mixins'
import { bp, color, font, paint } from '../../styles/tokens'
import { timerLabel } from '../../timer'
import type { TimerState } from '../../timer'
import { CoralBud } from '../ui/CoralBud'
import { IconNotYet, IconPause, IconRun, IconTime } from '../ui/icons'

const Capsule = styled.div<{ $compact: boolean }>`
  display: flex;
  align-items: stretch;
  justify-content: center;
  width: fit-content;
  max-width: 100%;
  margin: 0 auto 14px;
  padding: 4px;
  border-radius: 99px;
  background: ${color.surface};

  @media ${bp.md} {
    small {
      display: none;
    }
  }
  ${p =>
    p.$compact &&
    css`
      small {
        display: none;
      }
    `}
`

const Seg = styled.span<{ $hot?: boolean; $alert?: boolean; $paused?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border: 0;
  border-radius: 99px;
  background: transparent;
  color: inherit;
  font: 800 17px/1 ${font.display};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  & + & {
    border-left: 2px solid ${color.border};
    border-radius: 0;
  }
  small {
    font: 700 12px/1 ${font.body};
    color: ${color.textSecondary};
  }
  svg {
    width: 20px;
    height: 20px;
  }
  &:is(button) {
    cursor: pointer;
    ${focusRing}
  }
  &:is(button):disabled {
    cursor: default;
  }
  ${p =>
    p.$paused &&
    css`
      background: ${color.water};
      border-radius: 99px !important;
      border-left-color: transparent !important;
    `}
  ${p =>
    p.$hot &&
    css`
      background: ${color.water};
      border-radius: 99px !important;
      border-left-color: transparent !important;
      & + & {
        border-left-color: transparent;
      }
    `}
  ${p =>
    p.$alert &&
    css`
      background: ${paint.coral};
      color: ${paint.ink};
      border-radius: 99px !important;
      border-left-color: transparent !important;
      svg {
        color: ${paint.ink} !important;
      }
    `}
`

const NotYetIcon = styled(IconNotYet)`
  color: var(--paint-clay);
  html.dark & {
    color: ${paint.peach};
  }
`
const RunIcon = styled(IconRun)`
  color: ${paint.sea};
  html.dark & {
    color: ${paint.foam};
  }
`

/**
 * `count` is a number or a round's done/total; `clock` adds a timer segment; `compact` hides labels.
 */
export interface TallyProps {
  right: number
  notYet: number
  run: number
  count: number | { done: number; total: number }
  clock?: { seconds: number; state: TimerState; onToggle?: () => void }
  compact?: boolean
}

/**
 * The practice tally, one calm capsule: coral buds (right), ↺ (not yet), a wave (in a row),
 * the card count, and the optional clock. Sun stays reserved for reef words.
 */
export function Tally({ right, notYet, run, count, clock, compact = false }: TallyProps) {
  const counted = typeof count === 'number' ? `#${count}` : `${count.done}/${count.total}`
  return (
    <Capsule
      $compact={compact || Boolean(clock)}
      role="group"
      aria-label={`${right} right, ${notYet} not yet, ${run} in a row${
        clock ? `, ${timerLabel(clock.state, clock.seconds)}` : ''
      }`}
    >
      <Seg>
        <CoralBud size={20} />
        {right}
        <small>right</small>
      </Seg>
      <Seg>
        <NotYetIcon />
        {notYet}
        <small>not yet</small>
      </Seg>
      <Seg $hot={run >= 5}>
        <RunIcon />
        {run}
        <small>in a row</small>
      </Seg>
      <Seg style={{ color: 'var(--color-text-secondary)', fontSize: 15 }}>{counted}</Seg>
      {clock && (
        <Seg
          as="button"
          type="button"
          $alert={clock.state === 'low'}
          $paused={clock.state === 'paused'}
          disabled={!clock.onToggle}
          onClick={clock.onToggle}
          aria-label={timerLabel(clock.state, clock.seconds)}
        >
          {clock.state === 'paused' ? (
            <IconPause />
          ) : (
            <IconTime
              style={{ color: clock.state === 'low' ? undefined : 'var(--color-text-secondary)' }}
            />
          )}
          {clock.state === 'up' ? '0:00' : formatClock(clock.seconds)}
        </Seg>
      )}
    </Capsule>
  )
}
