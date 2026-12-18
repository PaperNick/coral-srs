import styled from 'styled-components'
import { budRow } from '../../session'
import { color } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'

const Root = styled.div`
  display: flex;
  justify-content: center;
  gap: 3px;
  width: fit-content;
  max-width: 100%;
  margin: 0 auto 16px;
  padding: 8px 10px;
  border-radius: 99px;
  background: ${color.surface};
`

/**
 * `grown` is the number of words that got stronger; `total` is all words reviewed.
 */
export interface BudRowProps {
  grown: number
  total: number
}

/** The buds grow in one after another. A big review shows a row of eight with its share grown. */
export function BudRow({ grown, total }: BudRowProps) {
  const noun = total === 1 ? 'word' : 'words'
  const row = budRow(grown, total)
  return (
    <Root role="img" aria-label={`${grown} of ${total} ${noun} got stronger`}>
      {Array.from({ length: row.total }, (_, index) => (
        <CoralBud
          key={index}
          size={26}
          empty={index >= row.grown}
          grow={index < row.grown}
          index={index}
        />
      ))}
    </Root>
  )
}
