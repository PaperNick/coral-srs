import styled from 'styled-components'
import { bp } from '../../styles/tokens'

/** The deck's two big next steps (Review, Learn new): the primary is wider; they stack on phones. */
export const NowActions = styled.div`
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 10px;
  margin-top: 16px;

  @media ${bp.md} {
    grid-template-columns: 1fr;
  }
`
