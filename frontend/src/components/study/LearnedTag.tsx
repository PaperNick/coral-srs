import styled from 'styled-components'
import { font } from '../../styles/tokens'
import { IconRight } from '../ui/icons'

const Root = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 99px;
  background: var(--c-panel);
  color: var(--c-fg);
  font: 800 14px/1 ${font.body};

  svg {
    width: 16px;
    height: 16px;
  }
`

/** "Learning": the word was shown and is now on its way. Takes the card's panel color; Sun stays for reef words. */
export function LearnedTag() {
  return (
    <Root>
      <IconRight />
      Learning
    </Root>
  )
}
