import type { DatasetSummary } from '@shared/types'
import { Modal } from '../ui'
import { AddDeckConfirmStep } from './AddDeckConfirmStep'
import { AddDeckDone } from './AddDeckDone'
import { AddDeckLinkStep } from './AddDeckLinkStep'
import { AddDeckStudyStep } from './AddDeckStudyStep'
import { Bars } from './AddDeckDialog.styles'
import { useAddDeck } from './useAddDeck'
import type { AddDeckStep } from './useAddDeck'

const TITLES: Record<AddDeckStep, string> = {
  link: 'Add from a link',
  study: 'How to study it',
  confirm: 'Ready to add',
  done: 'Added',
}
const STEP_NUMBER: Record<AddDeckStep, number> = { link: 1, study: 2, confirm: 3, done: 3 }

/** `decks` finds taken ids and links already added; `onCheckUpdates` opens an added deck to check it. */
interface AddDeckDialogProps {
  open: boolean
  decks: DatasetSummary[]
  onClose: () => void
  onAdded: () => void
  onCheckUpdates: (deck: DatasetSummary) => void
  onLesson: (deckId: string) => void
  onPractice: (deckId: string) => void
}

/**
 * Add a deck from a link in three short steps: check the link, say how to study it, confirm.
 * Nothing is stored until the last step.
 */
export function AddDeckDialog({
  open,
  decks,
  onClose,
  onAdded,
  onCheckUpdates,
  onLesson,
  onPractice,
}: AddDeckDialogProps) {
  const addDeck = useAddDeck(open, decks, onAdded)
  const { step, loaded, form, problems, possible, already, renamed, added } = addDeck

  return (
    <Modal open={open} onClose={onClose} title={TITLES[step]} size="sm">
      {step !== 'done' && (
        <Bars aria-hidden="true">
          {[1, 2, 3].map(number => (
            <i key={number} data-on={number <= STEP_NUMBER[step]} />
          ))}
        </Bars>
      )}

      {step === 'link' && (
        <AddDeckLinkStep
          link={addDeck.link}
          checking={addDeck.checking}
          loaded={loaded}
          problem={addDeck.problem}
          already={already}
          renamed={renamed}
          onLinkChange={addDeck.editLink}
          onSubmit={addDeck.submitLink}
          onCheckUpdates={onCheckUpdates}
          onClose={onClose}
        />
      )}

      {step === 'study' && form && loaded && (
        <AddDeckStudyStep
          loaded={loaded}
          form={form}
          possible={possible}
          problems={problems}
          onUpdate={addDeck.update}
          onToggleAsk={addDeck.toggleAsk}
          onBack={addDeck.backToLink}
          onNext={addDeck.goToConfirm}
        />
      )}

      {step === 'confirm' && form && loaded && (
        <AddDeckConfirmStep
          loaded={loaded}
          form={form}
          problems={problems}
          changingId={addDeck.changingId}
          saving={addDeck.saving}
          saveError={addDeck.saveError}
          onChangeId={addDeck.changeId}
          onStartChangeId={addDeck.startChangingId}
          onBack={addDeck.backToStudy}
          onAdd={() => void addDeck.add()}
        />
      )}

      {step === 'done' && added && (
        <AddDeckDone
          deck={added}
          onStart={() => {
            onClose()
            if (added.mode === 'srs') {
              onLesson(added.id)
            } else {
              onPractice(added.id)
            }
          }}
          onClose={onClose}
        />
      )}
    </Modal>
  )
}
