import styled from 'styled-components'
import { color, font, text } from '../../styles/tokens'

/** A small uppercase label above a group: "Deck progress", "Review steps", "How you answer". */
export const Overline = styled.span`
  font: 800 ${text.overline} / 1 ${font.body};
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${color.textSecondary};
`
