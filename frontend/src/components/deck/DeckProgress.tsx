import styled from 'styled-components'
import { bp, color, dur, ease, font, text } from '../../styles/tokens'
import { Dot } from '../ui/Dot'
import { IconNext } from '../ui/icons'
import { Overline } from '../ui/Overline'
import { ProgressBar } from '../ui/ProgressBar'
import { ReefChip } from '../ui/ReefChip'
import { formatCount } from '../../format'

const Root = styled.button`
  display: block;
  width: 100%;
  margin-top: 12px;
  padding: 14px 14px 12px;
  border: 0;
  border-radius: 18px;
  background: ${color.panel};
  color: ${color.text};
  font-family: ${font.body};
  text-align: left;
  cursor: pointer;
  transition: background-color ${dur.base} ${ease.out};

  &:hover,
  &:active {
    background: ${color.water};
  }
  &:focus-visible {
    outline: 3px solid ${color.focus};
    outline-offset: 2px;
  }
`
const Top = styled.span`
  display: flex;
  align-items: center;
  gap: 10px;

  > span {
    white-space: nowrap;
  }
  .pct {
    margin-left: auto;
    font: 800 26px/1 ${font.display};
  }
  .pct small {
    font: 700 ${text.overline} / 1 ${font.body};
    color: ${color.textSecondary};
  }
  .chev {
    flex: none;
    color: ${color.textSecondary};
    transition: transform ${dur.fast} ${ease.out};
  }
  /* On a phone the label and arrow share the top row and "0% on your reef" gets its own line. */
  @media ${bp.sm} {
    display: grid;
    grid-template-columns: 1fr auto;
    row-gap: 8px;

    .pct {
      grid-row: 2;
      grid-column: 1 / -1;
      margin-left: 0;
    }
    .chev {
      grid-row: 1;
      grid-column: 2;
    }
  }
  @media (hover: hover) {
    ${Root}:hover .chev {
      transform: translateX(3px);
    }
  }
`
const Bar = styled.span`
  display: block;
  margin: 10px 0 9px;
`
const Foot = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: ${color.textSecondary};
  font: 600 ${text.overline} / 1.2 ${font.body};
`

/** `growKey` lets the bar grow from the last value it showed for that deck. */
export interface DeckProgressProps {
  deckName: string
  total: number
  reef: number
  learning: number
  growKey: string
  onOpen: () => void
}

/** The deck's progress card: one bar where reef words (Sun) stand out. Tap for the full numbers. */
export function DeckProgress({
  deckName,
  total,
  reef,
  learning,
  growKey,
  onOpen,
}: DeckProgressProps) {
  const percent = total ? Math.round((reef / total) * 100) : 0
  const share = (n: number) => (total ? (n / total) * 100 : 0)
  return (
    <Root
      type="button"
      onClick={onOpen}
      aria-label={`Deck progress for ${deckName}: ${percent}% reef words. Show details`}
    >
      <Top>
        <Overline>Deck progress</Overline>
        <span className="pct">
          {percent}%<small> on your reef</small>
        </span>
        <IconNext className="chev" size={20} />
      </Top>
      <Bar>
        <ProgressBar
          growKey={growKey}
          segments={[
            { tone: 'reef', value: share(reef) },
            { tone: 'learn', value: share(learning) },
          ]}
        />
      </Bar>
      <Foot>
        <ReefChip>{formatCount(reef)} reef words</ReefChip>
        {learning > 0 && (
          <span>
            <Dot $color="var(--paint-coral)" /> {formatCount(learning)} learning
          </span>
        )}
      </Foot>
    </Root>
  )
}
