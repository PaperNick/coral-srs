import styled from 'styled-components'
import { color } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'

const Root = styled.div`
  display: flex;
  justify-content: center;
  gap: 4px;
  width: fit-content;
  margin: 0 auto 16px;
  padding: 8px 14px;
  border-radius: 99px;
  background: ${color.surface};
`

export interface BudRowProps {
  /** Words that moved up a step: grown buds. */
  grown: number
  /** All words reviewed: the rest show as empty buds. */
  total: number
}

/** The buds grow in one after another. */
export function BudRow({ grown, total }: BudRowProps) {
  const noun = total === 1 ? 'word' : 'words'
  return (
    <Root role="img" aria-label={`${grown} of ${total} ${noun} moved up a step`}>
      {Array.from({ length: total }, (_, index) => (
        <CoralBud key={index} size={26} empty={index >= grown} grow={index < grown} index={index} />
      ))}
    </Root>
  )
}
