import type { CSSProperties } from 'react'
import styled from 'styled-components'
import type { DatasetSummary } from '@shared/types'
import { formatCount } from '../format'
import { deckGlyph, groupByLanguage, languageGlyph, languageName } from '../lang'
import { bp, color, font, radius, text } from '../styles/tokens'
import { DeckGlyph, LanguageHeader } from './deck'
import { Dash, Greet, LanguageSection } from './Dashboard.styles'
import { Chip, Loading, Switch } from './ui'

interface DecksProps {
  datasets: DatasetSummary[] | null
  isHidden: (deckId: string) => boolean
  onSetHidden: (deck: DatasetSummary, hidden: boolean) => void
}

const List = styled.ul`
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
`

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

function decksSummary(datasets: DatasetSummary[], isHidden: (id: string) => boolean): string {
  const shown = datasets.filter(dataset => !isHidden(dataset.id)).length
  const verb = datasets.length === 1 ? 'deck is' : 'decks are'
  return `${shown} of ${datasets.length} ${verb} on your home screen. Hiding a deck keeps all its progress.`
}

function DeckRow({
  deck,
  shown,
  onSetHidden,
}: {
  deck: DatasetSummary
  shown: boolean
  onSetHidden: (deck: DatasetSummary, hidden: boolean) => void
}) {
  return (
    <Row $off={!shown} data-testid="deck-row">
      <DeckGlyph glyph={deckGlyph(deck)} lang={deck.language} size={56} />
      <Info>
        <h3>{deck.name}</h3>
        <Meta>
          <Chip tone={deck.mode === 'srs' ? 'hot' : 'default'}>
            {deck.mode === 'srs' ? 'Smart review' : 'Practice'}
          </Chip>
          {formatCount(deck.total)} {deck.type === 'vocabulary' ? 'words' : 'characters'}
        </Meta>
      </Info>
      <Control>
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

/** Every deck by language. Hiding only changes the home screen; progress is kept. */
export default function Decks({ datasets, isHidden, onSetHidden }: DecksProps) {
  if (!datasets) {
    return <Loading label="Loading your decks…" />
  }
  return (
    <Dash>
      <Greet>
        <div>
          <h1>Decks</h1>
          <p>{datasets.length ? decksSummary(datasets, isHidden) : 'No decks yet.'}</p>
        </div>
      </Greet>
      {groupByLanguage(datasets).map(([code, group], index) => {
        const name = languageName(code)
        return (
          <LanguageSection
            key={code}
            $afterWave={false}
            style={{ '--i': index + 1 } as CSSProperties}
            aria-labelledby={`decks-lang-${code}`}
          >
            <LanguageHeader
              id={`decks-lang-${code}`}
              lang={code}
              name={name}
              glyph={languageGlyph(code, name)}
              count={group.length}
            />
            <List>
              {group.map(deck => (
                <DeckRow
                  key={deck.id}
                  deck={deck}
                  shown={!isHidden(deck.id)}
                  onSetHidden={onSetHidden}
                />
              ))}
            </List>
          </LanguageSection>
        )
      })}
    </Dash>
  )
}
