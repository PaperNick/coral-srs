import type { DatasetConfig } from '@shared/types'
import { Button, Pippy } from '../ui'
import { Actions, Done } from './AddDeckDialog.styles'

interface AddDeckDoneProps {
  deck: DatasetConfig
  onStart: () => void
  onClose: () => void
}

export function AddDeckDone({ deck, onStart, onClose }: AddDeckDoneProps) {
  return (
    <Done>
      <Pippy pose="happy" size={120} />
      <h3>A new part of the reef is open.</h3>
      <p>
        <b>{deck.name}</b> is ready.{' '}
        {deck.mode === 'srs' ? 'Start with your first lesson.' : 'Start with a round of practice.'}
      </p>
      <Actions>
        <Button variant="primary" onClick={onStart}>
          {deck.mode === 'srs' ? 'Start lesson' : 'Start practice'}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </Actions>
    </Done>
  )
}
