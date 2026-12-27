import styled, { css } from 'styled-components'
import { color, dur, ease, paint } from '../../styles/tokens'
import { barShares } from '../../session'

/**
 * One segment per word in the session. Sorted by state, so shuffled questions never make it jump.
 *   todo = not answered · half = one of two questions right · up = both right (moves up)
 *   miss = missed (the drop is final; shown with a shape cue, not only color)
 * Past `MAX_SEGMENTS` words the segments get too thin to read, so they merge into one bar.
 */
export type SegmentState = 'todo' | 'half' | 'up' | 'miss'

export interface SegmentSpec {
  state: SegmentState
  now?: boolean
}

const MAX_SEGMENTS = 30

const Row = styled.div`
  display: flex;
  gap: 3px;
  height: 12px;
`

const Seg = styled.i<{ $state: SegmentState; $now: boolean }>`
  position: relative;
  flex: 1;
  overflow: hidden;
  border: 2px solid
    ${p => (p.$now ? (p.$state === 'miss' ? 'var(--paint-clay)' : paint.coral) : 'transparent')};
  border-radius: 6px;
  background: ${p => (p.$state === 'up' ? paint.coral : color.progressTrack)};
  transition: background-color ${dur.base} ${ease.out};

  ${p =>
    p.$state === 'half' &&
    css`
      &::before {
        content: '';
        position: absolute;
        inset: 0 50% 0 0;
        background: ${paint.coral};
      }
    `}
  ${p =>
    p.$state === 'miss' &&
    css`
      &::after {
        content: '';
        position: absolute;
        inset: auto 0 0 0;
        height: 45%;
        background: var(--paint-clay);
        html.dark & {
          background: ${paint.peach};
        }
      }
    `}
`

const Bar = styled.div`
  display: flex;
  align-items: flex-end;
  height: 12px;
  overflow: hidden;
  border-radius: 6px;
  background: ${color.progressTrack};

  i {
    height: 100%;
    background: ${paint.coral};
    transition: width ${dur.base} ${ease.out};
  }
  /* Lower than the rest, like a missed segment. */
  i + i {
    height: 45%;
    background: var(--paint-clay);
    html.dark & {
      background: ${paint.peach};
    }
  }
`

export interface SegmentedProgressProps {
  segments: SegmentSpec[]
  label: string
}

export function SegmentedProgress({ segments, label }: SegmentedProgressProps) {
  if (segments.length > MAX_SEGMENTS) {
    const { passed, missed } = barShares(segments)
    return (
      <Bar role="img" aria-label={label}>
        <i style={{ width: `${passed * 100}%` }} />
        <i style={{ width: `${missed * 100}%` }} />
      </Bar>
    )
  }
  return (
    <Row role="img" aria-label={label}>
      {segments.map((segment, index) => (
        <Seg key={index} $state={segment.state} $now={Boolean(segment.now)} />
      ))}
    </Row>
  )
}
