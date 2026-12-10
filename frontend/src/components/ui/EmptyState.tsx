import type { ReactNode } from 'react'
import styled from 'styled-components'
import { color, font, radius, tracking } from '../../styles/tokens'
import { Pippy } from './Pippy'
import type { PippyPose } from './Pippy'

/**
 * `action` is the one next step, e.g. a Button.
 */
export interface EmptyStateProps {
  pose?: PippyPose
  title: string
  children?: ReactNode
  action?: ReactNode
}

const Root = styled.div`
  max-width: 560px;
  margin: 0 auto;
  padding: 24px 20px;
  text-align: center;

  img {
    width: 150px;
    margin: 0 auto 10px;
  }
  h1 {
    margin: 0 0 8px;
    font: 800 36px/1.05 ${font.display};
    letter-spacing: ${tracking.heading};
  }
  p {
    max-width: 38ch;
    margin: 0 auto 16px;
    color: ${color.textSecondary};
  }
  code {
    padding: 2px 6px;
    border-radius: ${radius.sm};
    background: ${color.panel};
    font: 600 15px/1.4 ${font.mono};
  }
`

/** A calm "nothing here yet": Pippy, one line, one sentence, at most one action. */
export function EmptyState({ pose = 'curious', title, children, action }: EmptyStateProps) {
  return (
    <Root data-testid="empty-state">
      <Pippy pose={pose} />
      <h1>{title}</h1>
      {children && <p>{children}</p>}
      {action}
    </Root>
  )
}
