import styled from 'styled-components'
import { color, font } from '../../styles/tokens'

/** A keyboard key cap: `<Kbd>Enter</Kbd>`. Colors default to the surrounding surface. */
export const Kbd = styled.kbd`
  display: inline-grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-bottom: 2px solid transparent;
  border-radius: 6px;
  background: var(--kbd-bg, ${color.panel});
  color: var(--kbd-fg, ${color.text});
  font: 700 12px/1 ${font.mono};
`
