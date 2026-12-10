import type { ReactNode } from 'react'
import styled from 'styled-components'
import { color, font } from '../../styles/tokens'
import { SegmentedProgress } from './SegmentedProgress'
import type { SegmentSpec } from './SegmentedProgress'

const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
`

const Count = styled.span`
  font: 800 15px/1 ${font.display};

  small {
    font: 600 13px/1 ${font.body};
    color: ${color.textSecondary};
  }
`

/**
 * `timer` adds the `TimerPill` when a session timer is on.
 */
export interface SessionBarProps {
  segments: SegmentSpec[]
  label: string
  current: number
  total: number
  timer?: ReactNode
}

export function SessionBar({ segments, label, current, total, timer }: SessionBarProps) {
  return (
    <Row>
      <SegmentedProgress segments={segments} label={label} />
      <Count>
        {current} <small>/ {total}</small>
      </Count>
      {timer ?? <span />}
    </Row>
  )
}
