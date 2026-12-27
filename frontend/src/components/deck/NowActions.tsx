import styled from 'styled-components'
import { bp, color, font, text } from '../../styles/tokens'

/** The deck's two big next steps (Review, then Learn new), equal in size; they stack on phones. */
export const NowActions = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
  gap: 10px;
  margin-top: 16px;

  @media ${bp.md} {
    grid-template-columns: 1fr;
  }
`

/** The Review button with a quiet line under it. */
export const ReviewCell = styled.div`
  display: grid;
  gap: 6px;
  align-content: start;
`

/** "50 of 12,345 due. The rest are next." */
export const ReviewNote = styled.p`
  margin: 0 4px;
  color: ${color.textSecondary};
  font: 600 ${text.caption} / 1.3 ${font.body};
`
