import styled from 'styled-components'
import { color } from '../../styles/tokens'

export const SessionColumn = styled.div`
  max-width: 640px;
  margin: 0 auto;
  padding: 18px 16px 64px;
`

export const SessionFooter = styled.div`
  display: flex;
  justify-content: center;
  margin-top: 14px;
`

/** A line of quiet text under the card, with Pippy beside it. */
export const SessionNote = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 14px;
  color: ${color.textSecondary};
  font-size: 14px;
`
