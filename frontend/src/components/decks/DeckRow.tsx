import styled from 'styled-components'
import type { DatasetSummary } from '@shared/types'
import { formatItems } from '../../format'
import { deckGlyph } from '../../lang'
import { bp, color, font, radius, text } from '../../styles/tokens'
import { DeckGlyph } from '../deck'
import { Chip, IconButton, IconDelete, Switch } from '../ui'

const SOURCE_LABEL = { builtin: 'Built in', community: 'Community', custom: 'Custom link' } as const

const Row = styled.li<{ $off: boolean }>`
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 12px 16px 12px 12px;
  border-radius: ${radius.lg};
  background: ${color.surface};

  h3 {
    margin: 0 0 5px;
    font: 800 19px/1.15 ${font.display};
  }
  /* A hidden deck fades; the switch and chips stay readable. */
  > :first-child,
  h3 {
    opacity: ${p => (p.$off ? 0.55 : 1)};
  }

  @media ${bp.sm} {
    grid-template-columns: 48px minmax(0, 1fr) auto;
    gap: 12px;
    padding: 12px;

    h3 {
      font-size: 17px;
    }
    > :first-child {
      width: 48px;
      height: 48px;
      font-size: 22px;
    }
  }
`

const Info = styled.div`
  min-width: 0;
`

const Meta = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: ${color.textSecondary};
  font-size: ${text.caption};
`

const Control = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`

/** The word beside the switch; the switch says it all on a phone. */
const State = styled.span<{ $on: boolean }>`
  min-width: 54px;
  text-align: right;
  color: ${p => (p.$on ? color.text : color.textSecondary)};
  font: 800 ${text.overline} / 1 ${font.body};

  @media ${bp.sm} {
    display: none;
  }
`

interface DeckRowProps {
  deck: DatasetSummary
  shown: boolean
  onSetHidden: (deck: DatasetSummary, hidden: boolean) => void
  onRemove: (deck: DatasetSummary) => void
}

export function DeckRow({ deck, shown, onSetHidden, onRemove }: DeckRowProps) {
  const source = deck.source ?? 'builtin'
  return (
    <Row $off={!shown} data-testid="deck-row">
      <DeckGlyph glyph={deckGlyph(deck)} lang={deck.language} size={56} />
      <Info>
        <h3>{deck.name}</h3>
        <Meta>
          <Chip tone={deck.mode === 'srs' ? 'hot' : 'default'}>
            {deck.mode === 'srs' ? 'Smart review' : 'Practice'}
          </Chip>
          <Chip tone={source === 'community' ? 'default' : 'quiet'}>{SOURCE_LABEL[source]}</Chip>
          {formatItems(deck.total, deck.unit)}
        </Meta>
      </Info>
      <Control>
        {source !== 'builtin' && (
          <IconButton label={`Remove ${deck.name}`} onClick={() => onRemove(deck)}>
            <IconDelete size={18} />
          </IconButton>
        )}
        <State $on={shown}>{shown ? 'Shown' : 'Hidden'}</State>
        <Switch
          label={`Show ${deck.name} on your home screen`}
          checked={shown}
          onChange={checked => onSetHidden(deck, !checked)}
        />
      </Control>
    </Row>
  )
}
