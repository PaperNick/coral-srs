import type { DatasetSummary } from '@shared/types'
import { describeFound } from '../../decks/addDeck'
import type { IdChange } from '../../decks/addDeck'
import { DeckLinkError } from '../../decks/loadDeck'
import type { LoadedDeck } from '../../decks/loadDeck'
import { formatCount } from '../../format'
import { Button, IconLink, IconRefresh, Input, ModalFooter, Notice, Overline } from '../ui'
import { AddDeckCheck } from './AddDeckCheck'
import { Block, Checks, Lead, Problem } from './AddDeckDialog.styles'

interface AddDeckLinkStepProps {
  link: string
  checking: boolean
  loaded: LoadedDeck | null
  problem: DeckLinkError | null
  already?: DatasetSummary
  renamed: IdChange | null
  onLinkChange: (value: string) => void
  onSubmit: () => void
  onCheckUpdates: (deck: DatasetSummary) => void
  onClose: () => void
}

export function AddDeckLinkStep({
  link,
  checking,
  loaded,
  problem,
  already,
  renamed,
  onLinkChange,
  onSubmit,
  onCheckUpdates,
  onClose,
}: AddDeckLinkStepProps) {
  return (
    <form
      onSubmit={event => {
        event.preventDefault()
        if (already) {
          onCheckUpdates(already)
        } else {
          onSubmit()
        }
      }}
    >
      <Lead>
        Paste the link to a deck file (a <code>.json</code> in the Coral SRS deck format). We will
        check it before anything is added.
      </Lead>
      <Block>
        <Overline as="label" htmlFor="deck-link">
          Deck link
        </Overline>
        <Input
          id="deck-link"
          value={link}
          onChange={event => onLinkChange(event.target.value)}
          placeholder="https://example.org/my-deck.json"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          mono
          invalid={problem !== null}
          autoFocus
        />
      </Block>
      {problem && (
        <Block>
          <Notice tone="warn" live>
            {problem.message}
          </Notice>
          {problem.hint && <Problem>{problem.hint}</Problem>}
        </Block>
      )}
      {loaded && (
        <Checks>
          <AddDeckCheck>Link is reachable</AddDeckCheck>
          <AddDeckCheck>
            Valid deck file, <b>{formatCount(loaded.stats.count)} cards</b>
          </AddDeckCheck>
          <AddDeckCheck>
            Found: <b>{describeFound(loaded)}</b>
          </AddDeckCheck>
          {already ? (
            <AddDeckCheck warn>
              You already added this deck: <b>{already.name}</b>, version {already.version ?? 1}.
            </AddDeckCheck>
          ) : (
            renamed && (
              <AddDeckCheck warn>
                The id <code>{renamed.declared}</code> is already used by <b>{renamed.owner}</b>.
                This one will be added as <code>{renamed.becomes}</code>, with its own progress.
              </AddDeckCheck>
            )
          )}
        </Checks>
      )}
      <ModalFooter>
        <Button type="button" variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        {already ? (
          <Button type="submit" variant="primary" icon={<IconRefresh size={20} />}>
            Check for updates
          </Button>
        ) : loaded ? (
          <Button type="submit" variant="primary">
            Next
          </Button>
        ) : (
          <Button
            type="submit"
            variant="primary"
            icon={<IconLink size={20} />}
            disabled={!link.trim() || checking}
          >
            {checking ? 'Checking…' : 'Check link'}
          </Button>
        )}
      </ModalFooter>
    </form>
  )
}
