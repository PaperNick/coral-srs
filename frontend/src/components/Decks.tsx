import { useState } from 'react'
import type { CSSProperties } from 'react'
import styled from 'styled-components'
import type { DatasetSummary } from '@shared/types'
import { groupByLanguage, languageGlyph, languageName } from '../lang'
import { bp, color, font, radius, text } from '../styles/tokens'
import { LanguageHeader } from './deck'
import { Dash, Greet, LanguageSection } from './Dashboard.styles'
import { AddDeckDialog } from './decks/AddDeckDialog'
import { DeckRow } from './decks/DeckRow'
import { RemoveDeckDialog } from './decks/RemoveDeckDialog'
import { UpdateDeckDialog } from './decks/UpdateDeckDialog'
import { Button, IconLink, Loading } from './ui'

/** `onChanged` refreshes after an add or an update; `onRemoved` drops a deck with all its progress. */
interface DecksProps {
  datasets: DatasetSummary[] | null
  isHidden: (deckId: string) => boolean
  onSetHidden: (deck: DatasetSummary, hidden: boolean) => void
  onChanged: () => void
  onRemoved: (deck: DatasetSummary) => void
  onLesson: (deckId: string) => void
  onPractice: (deckId: string) => void
}

const List = styled.ul`
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
`

function decksSummary(datasets: DatasetSummary[], isHidden: (id: string) => boolean): string {
  const shown = datasets.filter(dataset => !isHidden(dataset.id)).length
  const verb = datasets.length === 1 ? 'deck is' : 'decks are'
  return `${shown} of ${datasets.length} ${verb} on your home screen. Hiding a deck keeps all its progress.`
}

const AddRow = styled.div`
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  margin-top: 26px;
  padding: 14px 16px 14px 12px;
  border-radius: ${radius.lg};
  box-shadow: inset 0 0 0 3px ${color.border};

  h3 {
    margin: 0 0 4px;
    font: 800 19px/1.15 ${font.display};
  }
  p {
    margin: 0;
    color: ${color.textSecondary};
    font-size: ${text.caption};
  }

  @media ${bp.sm} {
    grid-template-columns: 48px minmax(0, 1fr);
    gap: 12px;
    padding: 12px;

    > :last-child {
      grid-column: 1 / -1;
    }
  }
`

const AddGlyph = styled.span`
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  border-radius: 16px;
  background: ${color.panel};
`

/** Every deck by language. Hiding only changes the home screen; progress is kept. */
export default function Decks({
  datasets,
  isHidden,
  onSetHidden,
  onChanged,
  onRemoved,
  onLesson,
  onPractice,
}: DecksProps) {
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<DatasetSummary | null>(null)
  const [updating, setUpdating] = useState<DatasetSummary | null>(null)
  // Decks a check found a newer version for (and which version), until the update is applied.
  // Not remembered: a check only runs when asked.
  const [outdated, setOutdated] = useState<ReadonlyMap<string, number | undefined>>(new Map())

  const markOutdated = (deckId: string, available: boolean, version?: number) =>
    setOutdated(previous => {
      if (!available && !previous.has(deckId)) {
        return previous
      }
      const next = new Map(previous)
      if (available) {
        next.set(deckId, version)
      } else {
        next.delete(deckId)
      }
      return next
    })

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
                  hasUpdate={outdated.has(deck.id)}
                  updateVersion={outdated.get(deck.id)}
                  onSetHidden={onSetHidden}
                  onCheckUpdate={setUpdating}
                  onRemove={setRemoving}
                />
              ))}
            </List>
          </LanguageSection>
        )
      })}

      <AddRow>
        <AddGlyph>
          <IconLink size={26} />
        </AddGlyph>
        <div>
          <h3>Add from a link</h3>
          <p>Got a deck file somewhere else? Paste its link and choose how to study it.</p>
        </div>
        <Button variant="secondary" icon={<IconLink size={20} />} onClick={() => setAdding(true)}>
          Add from link
        </Button>
      </AddRow>

      <AddDeckDialog
        open={adding}
        decks={datasets}
        onClose={() => setAdding(false)}
        onAdded={onChanged}
        onCheckUpdates={deck => {
          setAdding(false)
          setUpdating(deck)
        }}
        onLesson={onLesson}
        onPractice={onPractice}
      />
      <UpdateDeckDialog
        key={updating?.id ?? 'closed'}
        deck={updating}
        onClose={() => setUpdating(null)}
        onChecked={markOutdated}
        onApplied={onChanged}
        onLesson={deckId => {
          setUpdating(null)
          onLesson(deckId)
        }}
        onPractice={deckId => {
          setUpdating(null)
          onPractice(deckId)
        }}
      />
      <RemoveDeckDialog
        deck={removing}
        onClose={() => setRemoving(null)}
        onRemoved={deck => {
          markOutdated(deck.id, false)
          setRemoving(null)
          onRemoved(deck)
        }}
        onHideInstead={deck => {
          setRemoving(null)
          onSetHidden(deck, true)
        }}
      />
    </Dash>
  )
}
