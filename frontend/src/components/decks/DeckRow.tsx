import styled from 'styled-components'
import type { DatasetSummary } from '@shared/types'
import { formatItems } from '../../format'
import { deckGlyph } from '../../lang'
import { bp, color, font, radius, text } from '../../styles/tokens'
import { DeckGlyph } from '../deck'
import { Button, Chip, IconButton, IconDelete, IconRefresh, Switch } from '../ui'

const SOURCE_LABEL = { builtin: 'Built in', community: 'Community', custom: 'Custom link' } as const

/**
 * Name and chips sit in two rows beside the tile; the buttons and the switch take the right. On a
 * phone the chips get the full width under the name and the buttons drop to a row of their own, so
 * an outdated deck is four lines (name, chips, count, buttons) instead of a column of wrapped chips.
 */
const Row = styled.li<{ $off: boolean; $update: boolean }>`
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto auto;
  grid-template-areas:
    'glyph name tools switch'
    'glyph meta tools switch';
  align-items: center;
  column-gap: 14px;
  padding: 12px 16px 12px 12px;
  border-radius: ${radius.lg};
  background: ${p =>
    p.$update ? `color-mix(in srgb, ${color.water} 38%, ${color.surface})` : color.surface};
  box-shadow: ${p => (p.$update ? `inset 0 0 0 2px ${color.water}` : 'none')};

  /* A hidden deck fades; the switch and chips stay readable. */
  > :first-child,
  h3 {
    opacity: ${p => (p.$off ? 0.55 : 1)};
  }
  > :first-child {
    grid-area: glyph;
  }

  @media ${bp.sm} {
    grid-template-columns: 48px minmax(0, 1fr) auto;
    grid-template-areas:
      'glyph name switch'
      'glyph meta meta'
      'glyph tools tools';
    column-gap: 12px;
    padding: 12px;

    > :first-child {
      width: 48px;
      height: 48px;
      font-size: 22px;
    }
  }
`

const Name = styled.h3`
  grid-area: name;
  align-self: end;
  margin: 0;
  font: 800 19px/1.15 ${font.display};

  @media ${bp.sm} {
    font-size: 17px;
  }
`

const Meta = styled.div`
  grid-area: meta;
  align-self: start;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 5px;
  color: ${color.textSecondary};
  font-size: ${text.caption};
`

const Tools = styled.div`
  grid-area: tools;
  display: flex;
  align-items: center;
  gap: 4px;

  @media ${bp.sm} {
    margin-top: 6px;
  }
`

const SwitchSlot = styled.div`
  grid-area: switch;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: 8px;

  @media ${bp.sm} {
    margin-left: 0;
  }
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

/** `hasUpdate` marks a checked deck with an update to apply; `updateVersion` is its new version. */
interface DeckRowProps {
  deck: DatasetSummary
  shown: boolean
  hasUpdate?: boolean
  updateVersion?: number
  onSetHidden: (deck: DatasetSummary, hidden: boolean) => void
  onCheckUpdate: (deck: DatasetSummary) => void
  onRemove: (deck: DatasetSummary) => void
}

export function DeckRow({
  deck,
  shown,
  hasUpdate = false,
  updateVersion,
  onSetHidden,
  onCheckUpdate,
  onRemove,
}: DeckRowProps) {
  const source = deck.source ?? 'builtin'
  const newer = updateVersion !== undefined && updateVersion > (deck.version ?? 1)
  return (
    <Row $off={!shown} $update={hasUpdate} data-testid="deck-row">
      <DeckGlyph glyph={deckGlyph(deck)} lang={deck.language} size={56} />
      <Name>{deck.name}</Name>
      <Meta>
        <Chip tone={deck.mode === 'srs' ? 'hot' : 'default'}>
          {deck.mode === 'srs' ? 'Smart review' : 'Practice'}
        </Chip>
        <Chip tone={source === 'community' ? 'default' : 'quiet'}>{SOURCE_LABEL[source]}</Chip>
        {formatItems(deck.total, deck.unit)}
      </Meta>
      {source !== 'builtin' && (
        <Tools>
          {hasUpdate ? (
            <Button
              variant="primary"
              icon={<IconRefresh size={18} />}
              aria-label={
                newer ? `Update ${deck.name} to version ${updateVersion}` : `Update ${deck.name}`
              }
              onClick={() => onCheckUpdate(deck)}
            >
              {newer ? `Update to v${updateVersion}` : 'Update'}
            </Button>
          ) : (
            <IconButton
              label={`Check ${deck.name} for updates`}
              onClick={() => onCheckUpdate(deck)}
            >
              <IconRefresh size={18} />
            </IconButton>
          )}
          <IconButton label={`Remove ${deck.name}`} onClick={() => onRemove(deck)}>
            <IconDelete size={18} />
          </IconButton>
        </Tools>
      )}
      <SwitchSlot>
        <State $on={shown}>{shown ? 'Shown' : 'Hidden'}</State>
        <Switch
          label={`Show ${deck.name} on your home screen`}
          checked={shown}
          onChange={checked => onSetHidden(deck, !checked)}
        />
      </SwitchSlot>
    </Row>
  )
}
