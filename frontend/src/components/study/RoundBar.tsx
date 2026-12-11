import styled from 'styled-components'
import { color, dur, ease, paint } from '../../styles/tokens'

const Track = styled.div`
  height: 8px;
  margin: -4px 4px 14px;
  overflow: hidden;
  border-radius: 4px;
  background: ${color.progressTrack};
`

const Fill = styled.i<{ $share: number }>`
  display: block;
  width: ${p => p.$share * 100}%;
  height: 100%;
  border-radius: 4px;
  background: ${paint.coral};
  transition: width ${dur.base} ${ease.out};
`

export interface RoundBarProps {
  done: number
  total: number
}

/** A slim Coral bar under the tally: it fills as the round's cards are anchored. The tally says the numbers. */
export function RoundBar({ done, total }: RoundBarProps) {
  return (
    <Track aria-hidden="true">
      <Fill $share={total > 0 ? Math.min(1, done / total) : 0} />
    </Track>
  )
}
