import type { ReactNode } from 'react'
import styled from 'styled-components'
import { border, color, font, text } from '../../styles/tokens'

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0 4px;
  margin-top: 14px;
  border-top: ${border.width} solid ${color.border};

  b {
    display: block;
    font: 800 ${text.caption} / 1.2 ${font.body};
  }
  span {
    font-size: ${text.overline};
    color: ${color.textSecondary};
  }
`

export interface LinkRowProps {
  title: string
  description?: string
  action: ReactNode
}

/** A titled row with one action at the end: "Review steps · 8 steps, 1h → 20d  ✎". */
export function LinkRow({ title, description, action }: LinkRowProps) {
  return (
    <Row>
      <div>
        <b>{title}</b>
        {description && <span>{description}</span>}
      </div>
      {action}
    </Row>
  )
}
