import styled, { css } from 'styled-components'
import { color, dur, ease, paint } from '../../styles/tokens'

/**
 * One segment per word in the session. Sorted by state, so shuffled questions never make it jump.
 *   todo = not answered · half = one of two questions right · up = both right (moves up)
 *   miss = missed (the drop is final; shown with a shape cue, not only color)
 */
export type SegmentState = 'todo' | 'half' | 'up' | 'miss'

export interface SegmentSpec {
  state: SegmentState
  now?: boolean
}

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

export interface SegmentedProgressProps {
  segments: SegmentSpec[]
  label: string
}

export function SegmentedProgress({ segments, label }: SegmentedProgressProps) {
  return (
    <Row role="img" aria-label={label}>
      {segments.map((segment, index) => (
        <Seg key={index} $state={segment.state} $now={Boolean(segment.now)} />
      ))}
    </Row>
  )
}
