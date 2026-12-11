import styled from 'styled-components'
import { font, paint } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'
import { formatCount } from '../../format'

const Root = styled.div`
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 20px;
  background: ${paint.sun};
  color: ${paint.ink};

  b {
    display: block;
    font: 800 38px/1 ${font.display};
  }
  span {
    font: 700 15px/1.3 ${font.body};
  }
`

/** The deck's reef words, big, in Sun: the brightest thing in the progress details. */
export function ReefHero({ reef, percent }: { reef: number; percent: number }) {
  return (
    <Root>
      <CoralBud grow size={54} />
      <div>
        <b>{formatCount(reef)}</b>
        <span>reef words · {percent}% of the deck, learned for good</span>
      </div>
    </Root>
  )
}
