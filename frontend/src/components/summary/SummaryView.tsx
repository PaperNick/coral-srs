import type { ReactNode } from 'react'
import styled from 'styled-components'
import { bp, color, font, tracking } from '../../styles/tokens'
import { Pippy } from '../ui/Pippy'
import type { PippyPose } from '../ui/Pippy'

const Root = styled.section`
  position: relative;
  padding: 30px 22px 28px;
  border-radius: 26px;
  background: ${color.water};
  text-align: center;

  @media ${bp.sm} {
    padding: 24px 16px 22px;
  }
`

const Eyebrow = styled.div`
  color: ${color.accent};
  font: 800 13px/1 ${font.body};
  letter-spacing: 0.14em;
  text-transform: uppercase;
`

const Title = styled.h2`
  margin: 10px 0 8px;
  font: 800 34px/1.05 ${font.display};
  letter-spacing: ${tracking.heading};
`

const Text = styled.p`
  max-width: 34ch;
  margin: 0 auto 18px;
  color: ${color.textSecondary};
  font-size: 17px;
`

/** The stat cards of a summary: three across. */
export const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 0 0 18px;
`

export const SummaryActions = styled.div`
  display: grid;
  gap: 8px;

  > button {
    width: 100%;
  }
`

/**
 * `buds` is a `BudRow` for reviews; `stats` is a `StatGrid` of center `StatTile`s.
 */
export interface SummaryViewProps {
  pose: PippyPose
  eyebrow: string
  title: ReactNode
  text?: string
  buds?: ReactNode
  stats: ReactNode
  actions: ReactNode
}

/**
 * The end of a session, on calm water: Pippy, one line of praise, the stats, one clear next step.
 * One layout for review, lesson, practice, time's up and round complete; only the copy and buttons change.
 */
export function SummaryView({
  pose,
  eyebrow,
  title,
  text,
  buds,
  stats,
  actions,
}: SummaryViewProps) {
  return (
    <Root>
      <Pippy pose={pose} size={150} style={{ margin: '0 auto 6px' }} />
      <Eyebrow>{eyebrow}</Eyebrow>
      <Title>{title}</Title>
      {text && <Text>{text}</Text>}
      {buds}
      {stats}
      {actions}
    </Root>
  )
}
