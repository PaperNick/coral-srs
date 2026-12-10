import styled, { css } from 'styled-components'
import { bp, color, font, paint } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'
import { IconNotYet, IconRun } from '../ui/icons'

const Capsule = styled.div`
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
`

const Seg = styled.span<{ $hot?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 99px;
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

export interface TallyProps {
  /** Right answers (each one a coral bud: another layer). */
  right: number
  notYet: number
  /** Answers in a row. Highlights from 5. */
  run: number
  /** Cards answered (`#12`). */
  count: number
}

/**
 * The practice tally, one calm capsule: coral buds (right), ↺ (not yet), a wave (in a row) and
 * the card count. Sun stays reserved for reef words.
 */
export function Tally({ right, notYet, run, count }: TallyProps) {
  return (
    <Capsule role="group" aria-label={`${right} right, ${notYet} not yet, ${run} in a row`}>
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
      <Seg style={{ color: 'var(--color-text-secondary)', fontSize: 15 }}>#{count}</Seg>
    </Capsule>
  )
}
