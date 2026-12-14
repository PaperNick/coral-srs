import { describeDefaultSteps, entryOf } from '../../decks/addDeck'
import type { DeckForm, FormProblems } from '../../decks/addDeck'
import type { LoadedDeck } from '../../decks/loadDeck'
import { formatCount } from '../../format'
import { deckGlyph } from '../../lang'
import { DeckGlyph } from '../deck'
import { Button, Chip, IconEdit, IconInstall, Input, ModalFooter, Notice, Overline } from '../ui'
import { AddDeckCheck } from './AddDeckCheck'
import { Block, Checks, IdRow, Problem, Recap } from './AddDeckDialog.styles'

interface AddDeckConfirmStepProps {
  loaded: LoadedDeck
  form: DeckForm
  problems: FormProblems
  changingId: boolean
  saving: boolean
  saveError: string
  onChangeId: (value: string) => void
  onStartChangeId: () => void
  onBack: () => void
  onAdd: () => void
}

export function AddDeckConfirmStep({
  loaded,
  form,
  problems,
  changingId,
  saving,
  saveError,
  onChangeId,
  onStartChangeId,
  onBack,
  onAdd,
}: AddDeckConfirmStepProps) {
  return (
    <>
      <Recap>
        <DeckGlyph glyph={deckGlyph(entryOf(form, loaded))} lang={form.language} size={64} />
        <div>
          <h3>{form.name.trim()}</h3>
          <div>
            <Chip tone={form.mode === 'srs' ? 'hot' : 'default'}>
              {form.mode === 'srs' ? 'Smart review' : 'Practice'}
            </Chip>
            <Chip tone="quiet">Custom link</Chip>
          </div>
        </div>
      </Recap>
      <Checks>
        <AddDeckCheck>
          {formatCount(loaded.stats.count)} {form.unit} · asks{' '}
          {form.ask.map((kind, index) => (
            <span key={kind}>
              {index > 0 && ' and '}
              <b>{kind}</b>
            </span>
          ))}{' '}
          · answer by <b>{form.answer === 'type' ? 'typing' : 'checking yourself'}</b>
        </AddDeckCheck>
        {form.mode === 'srs' && <AddDeckCheck>{describeDefaultSteps()}</AddDeckCheck>}
      </Checks>
      <IdRow>
        <div>
          <Overline as="label" htmlFor="deck-id">
            Deck id
          </Overline>
          {changingId ? (
            <Input
              id="deck-id"
              value={form.id}
              onChange={event => onChangeId(event.target.value)}
              invalid={Boolean(problems.id)}
              mono
              autoFocus
              autoComplete="off"
              spellCheck={false}
            />
          ) : (
            <code>{form.id}</code>
          )}
          {changingId && (
            <Problem $bad={Boolean(problems.id)}>
              {problems.id ?? 'Free to use. It names the deck in links and keeps your progress.'}
            </Problem>
          )}
        </div>
        {!changingId && (
          <Button variant="quiet" icon={<IconEdit size={16} />} onClick={onStartChangeId}>
            Change
          </Button>
        )}
      </IdRow>
      <Block>
        <Notice tone="muted">
          This deck comes from <b>{new URL(loaded.origin).host}</b>, not from the Coral SRS catalog.
          We only read the file; nothing in it can run. Make sure you trust the source.
        </Notice>
        {saveError && (
          <Notice tone="warn" live>
            {saveError}
          </Notice>
        )}
      </Block>
      <ModalFooter>
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="primary"
          icon={<IconInstall size={20} />}
          disabled={Boolean(problems.id) || saving}
          onClick={onAdd}
        >
          {saving ? 'Adding…' : 'Add deck'}
        </Button>
      </ModalFooter>
    </>
  )
}
