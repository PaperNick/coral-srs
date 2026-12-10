import styled from 'styled-components'
import { color, font, text } from '../../styles/tokens'
import { Dot } from '../ui/Dot'

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  color: ${color.textSecondary};
  font: 600 ${text.overline} / 1 ${font.body};

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
`

export interface LegendItem {
  color: string
  label: string
}

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <Row>
      {items.map(item => (
        <span key={item.label}>
          <Dot $color={item.color} />
          {item.label}
        </span>
      ))}
    </Row>
  )
}
