import { useEffect, useState } from 'react'
import styled from 'styled-components'
import type { DatasetSummary, DeckUpdateSummary } from '@shared/types'
import {
  cards,
  describeApplied,
  describeRemoval,
  isUpToDate,
  nothingToApply,
} from '../../decks/updateDeck'
import { formatCount } from '../../format'
import { deckGlyph } from '../../lang'
import { bp, color, font, radius, text } from '../../styles/tokens'
import { DeckGlyph } from '../deck'
import {
  Button,
  ChoiceCard,
  ChoiceList,
  Chip,
  IconDelete,
  IconDecks,
  IconNext,
  IconRefresh,
  Loading,
  Modal,
  ModalFooter,
  Notice,
  Overline,
} from '../ui'
import { AddDeckCheck } from './AddDeckCheck'
import { UpdateCardList } from './UpdateCardList'
import { Block, Checks, Done, Actions, Lead, Problem } from './AddDeckDialog.styles'
import { useUpdateDeck } from './useUpdateDeck'

/** `deck` is null while the dialog is closed. */
interface UpdateDeckDialogProps {
  deck: DatasetSummary | null
  onClose: () => void
  onChecked: (deckId: string, available: boolean, version?: number) => void
  onApplied: () => void
  onLesson: (deckId: string) => void
  onPractice: (deckId: string) => void
}

const Head = styled.div`
  display: grid;
  grid-template-columns: 64px 1fr;
  align-items: center;
  gap: 14px;
  margin-bottom: 4px;

  h3 {
    margin: 0 0 6px;
    font: 800 24px/1.1 ${font.display};
  }
  div > div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    color: ${color.textSecondary};
    font-size: ${text.caption};
  }
`

const LinkBox = styled.code`
  display: block;
  padding: 14px;
  border-radius: ${radius.lg};
  background: ${color.panel};
  font: 500 ${text.caption} / 1.3 ${font.mono};
  overflow-wrap: anywhere;
`

const Delta = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;

  @media ${bp.sm} {
    gap: 6px;
  }
`

/** A count that opens the cards behind it. A zero is dimmed and does nothing. */
const Tile = styled.button`
  position: relative;
  display: grid;
  /* Numbers share one baseline whatever the label does, so a wrapped label never shifts them. */
  align-content: start;
  justify-items: center;
  gap: 6px;
  min-width: 0;
  padding: 12px 8px;
  border: 0;
  border-radius: ${radius.lg};
  background: ${color.panel};
  color: ${color.text};
  text-align: center;
  cursor: pointer;

  b {
    font: 800 26px/1 ${font.display};
  }
  span {
    color: ${color.textSecondary};
    font: 800 ${text.overline} / 1.2 ${font.body};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  svg {
    position: absolute;
    top: 8px;
    right: 6px;
    width: 14px;
    height: 14px;
    color: ${color.textSecondary};
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  &:disabled svg {
    display: none;
  }
  &:focus-visible {
    outline: 3px solid ${color.focus};
    outline-offset: 2px;
  }

  @media ${bp.sm} {
    padding: 12px 4px;

    b {
      font-size: 22px;
    }
    span {
      font-size: 10px;
      letter-spacing: 0.04em;
    }
  }
`

const Spacer = styled.div`
  margin-top: 14px;
`

const Versions = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 2px;

  svg {
    color: ${color.textSecondary};
  }
`

/** "V2", or "V2 › V3" with the new version in foam: the old one recedes, the new one stands out. */
function VersionChips({ summary, version }: { summary?: DeckUpdateSummary; version?: number }) {
  if (summary && summary.toVersion !== summary.fromVersion) {
    return (
      <Versions>
        <Chip tone="quiet" title={`Version ${summary.fromVersion}`}>
          V{summary.fromVersion}
        </Chip>
        <IconNext size={14} aria-hidden="true" />
        <Chip tone="default" title={`Version ${summary.toVersion}`}>
          V{summary.toVersion}
        </Chip>
      </Versions>
    )
  }
  const shown = summary?.fromVersion ?? version ?? 1
  return (
    <Chip tone="quiet" title={`Version ${shown}`}>
      V{shown}
    </Chip>
  )
}

type CardView = 'added' | 'changed' | 'dropped'

const VIEW_TITLE: Record<CardView, string> = {
  added: 'New cards',
  changed: 'Changed',
  dropped: 'Not in file',
}

export function UpdateDeckDialog({
  deck,
  onClose,
  onChecked,
  onApplied,
  onLesson,
  onPractice,
}: UpdateDeckDialogProps) {
  const update = useUpdateDeck(deck, onChecked, onApplied)
  const { phase, dropped, saving } = update
  const [view, setView] = useState<CardView | null>(null)
  const found = phase.kind === 'found' ? phase.check.summary : undefined
  const preview = found?.cards

  // A different deck, or a new check, starts on the summary again.
  useEffect(() => setView(null), [deck?.id, phase.kind])

  const listing = view !== null && preview !== undefined && deck !== null
  const title = listing
    ? VIEW_TITLE[view]
    : phase.kind === 'done'
      ? 'Updated'
      : found?.available
        ? 'Update available'
        : 'Check for updates'

  return (
    <Modal
      open={deck !== null}
      onClose={onClose}
      title={title}
      onBack={listing ? () => setView(null) : undefined}
      size="sm"
    >
      {listing && view === 'added' && (
        <UpdateCardList
          kind="added"
          language={deck.language}
          cards={preview.added}
          practice={deck.mode !== 'srs'}
          onBack={() => setView(null)}
        />
      )}
      {listing && view === 'changed' && (
        <UpdateCardList
          kind="changed"
          language={deck.language}
          cards={preview.changed}
          onBack={() => setView(null)}
        />
      )}
      {listing && view === 'dropped' && (
        <UpdateCardList
          kind="dropped"
          language={deck.language}
          cards={preview.dropped}
          onBack={() => setView(null)}
          onRemove={() => {
            update.setDropped('remove')
            setView(null)
          }}
        />
      )}

      {deck && phase.kind === 'done' && (
        <Done>
          <DeckGlyph glyph={deckGlyph(deck)} lang={deck.language} size={72} />
          <h3>Updated to version {phase.summary.toVersion}</h3>
          <p>{describeApplied(phase.summary, phase.dropped, deck.mode !== 'srs')}</p>
          <Actions>
            {phase.summary.added > 0 && (
              <Button
                variant="primary"
                onClick={() => (deck.mode === 'srs' ? onLesson(deck.id) : onPractice(deck.id))}
              >
                {deck.mode === 'srs' ? 'Start lesson' : 'Start practice'}
              </Button>
            )}
            <Button variant={phase.summary.added > 0 ? 'secondary' : 'primary'} onClick={onClose}>
              Done
            </Button>
          </Actions>
        </Done>
      )}

      {deck && phase.kind !== 'done' && !listing && (
        <>
          <Head>
            <DeckGlyph glyph={deckGlyph(deck)} lang={deck.language} size={64} />
            <div>
              <h3>{deck.name}</h3>
              <div>
                <Chip tone={deck.mode === 'srs' ? 'hot' : 'default'}>
                  {deck.mode === 'srs' ? 'Smart review' : 'Practice'}
                </Chip>
                <Chip tone="quiet">Custom link</Chip>
                <VersionChips summary={found} version={deck.version} />
              </div>
            </div>
          </Head>

          {phase.kind === 'checking' && (
            <>
              <Block>
                <Overline>Deck link</Overline>
                <LinkBox>{deck.origin}</LinkBox>
              </Block>
              <Loading label="Reading the link…" />
              <ModalFooter>
                <Button variant="quiet" onClick={onClose}>
                  Cancel
                </Button>
              </ModalFooter>
            </>
          )}

          {phase.kind === 'failed' && (
            <>
              <Block>
                <Overline>Deck link</Overline>
                <LinkBox>{deck.origin}</LinkBox>
              </Block>
              <Block>
                <Notice tone="warn" live>
                  {phase.error.message}
                </Notice>
                {phase.error.hint && <Problem>{phase.error.hint}</Problem>}
                <Problem>Your deck is unchanged.</Problem>
              </Block>
              <ModalFooter>
                <Button variant="quiet" onClick={onClose}>
                  Close
                </Button>
                <Button variant="primary" icon={<IconRefresh size={20} />} onClick={update.retry}>
                  Try again
                </Button>
              </ModalFooter>
            </>
          )}

          {phase.kind === 'found' && found && (
            <FoundBody
              summary={found}
              dropped={dropped}
              saving={saving}
              error={update.saveError}
              onDropped={update.setDropped}
              onApply={() => void update.apply()}
              onOpen={setView}
              onClose={onClose}
            />
          )}
        </>
      )}
    </Modal>
  )
}

interface FoundBodyProps {
  summary: DeckUpdateSummary
  dropped: 'keep' | 'remove'
  saving: boolean
  error: string
  onDropped: (choice: 'keep' | 'remove') => void
  onApply: () => void
  onOpen: (view: CardView) => void
  onClose: () => void
}

function FoundBody({
  summary,
  dropped,
  saving,
  error,
  onDropped,
  onApply,
  onOpen,
  onClose,
}: FoundBodyProps) {
  if (isUpToDate(summary)) {
    return (
      <>
        <Checks>
          <AddDeckCheck>Link is reachable</AddDeckCheck>
          <AddDeckCheck>
            <b>Up to date.</b> All {formatCount(summary.unchanged)} cards match version{' '}
            {summary.fromVersion}.
          </AddDeckCheck>
        </Checks>
        <ModalFooter>
          <Button variant="quiet" onClick={onClose}>
            Close
          </Button>
        </ModalFooter>
      </>
    )
  }

  const onlyDropped =
    summary.added + summary.changed === 0 && summary.toVersion <= summary.fromVersion
  const empty = nothingToApply(summary, dropped)
  const label =
    dropped === 'remove' && summary.dropped > 0
      ? `Update and remove ${formatCount(summary.dropped, true)}`
      : summary.toVersion > summary.fromVersion
        ? `Update to v${summary.toVersion}`
        : 'Update'
  const tiles: Array<{ view: CardView; count: number; label: string; name: string }> = [
    { view: 'added', count: summary.added, label: 'New cards', name: 'new cards' },
    { view: 'changed', count: summary.changed, label: 'Changed', name: 'changed cards' },
    {
      view: 'dropped',
      count: summary.dropped,
      label: 'Not in file',
      name: 'cards not in the file',
    },
  ]

  return (
    <>
      <Lead as="div">
        {onlyDropped ? (
          <>
            The cards are the same, except{' '}
            <b>{formatCount(summary.dropped)} the file no longer has</b>. Nothing new to learn.
          </>
        ) : summary.toVersion > summary.fromVersion ? (
          'A newer version is available. Your progress on every card that stays is kept.'
        ) : (
          'The file has changed since you added it. Your progress on every card that stays is kept.'
        )}
      </Lead>

      <Delta>
        {tiles.map(tile => (
          <Tile
            key={tile.view}
            type="button"
            disabled={tile.count === 0 || summary.cards === undefined}
            aria-label={`${tile.count.toLocaleString('en')} ${tile.name}. Show them`}
            title={tile.count.toLocaleString('en')}
            onClick={() => onOpen(tile.view)}
          >
            <b>{formatCount(tile.count, true)}</b>
            <span>{tile.label}</span>
            <IconNext aria-hidden="true" />
          </Tile>
        ))}
      </Delta>

      {summary.dropped > 0 && (
        <>
          <Spacer>
            <ChoiceList aria-label="What to do with the cards not in the file">
              <ChoiceCard
                selected={dropped === 'keep'}
                label="Keep them"
                description="They stay in your deck, with their progress. They just will not be updated."
                icon={<IconDecks size={20} />}
                onClick={() => onDropped('keep')}
              />
              <ChoiceCard
                selected={dropped === 'remove'}
                label="Remove them"
                description={describeRemoval(summary)}
                icon={<IconDelete size={20} />}
                onClick={() => onDropped('remove')}
              />
            </ChoiceList>
          </Spacer>
          {dropped === 'remove' && (
            <Problem $bad>
              This can’t be undone.
              {summary.droppedWithProgress > 0 &&
                ` ${cards(summary.droppedWithProgress)} with progress will be deleted.`}
            </Problem>
          )}
        </>
      )}

      {error && (
        <Block>
          <Notice tone="warn" live>
            {error}
          </Notice>
        </Block>
      )}
      <ModalFooter>
        <Button variant="quiet" onClick={onClose}>
          {empty ? 'Close' : 'Not now'}
        </Button>
        <Button
          variant="primary"
          icon={<IconRefresh size={20} />}
          disabled={empty || saving}
          onClick={onApply}
        >
          {saving ? 'Updating…' : empty ? 'Nothing to update' : label}
        </Button>
      </ModalFooter>
    </>
  )
}
