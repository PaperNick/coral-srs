import { useEffect, useState } from 'react'
import styled from 'styled-components'
import type { DatasetSummary } from '@shared/types'
import { plainErrorMessage } from '../../errors'
import { formatItems } from '../../format'
import { store } from '../../store'
import { Button, IconDelete, IconHidden, Modal, ModalFooter, Notice } from '../ui'

/** `deck` is null while the dialog is closed. */
interface RemoveDeckDialogProps {
  deck: DatasetSummary | null
  onClose: () => void
  onRemoved: (deck: DatasetSummary) => void
  onHideInstead: (deck: DatasetSummary) => void
}

const Lead = styled.p`
  margin: 0 0 14px;
  line-height: 1.45;
`

const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`

/**
 * The one destructive action on the Decks page, so the one with a confirmation. It leads with the
 * safe way out: a hidden deck keeps all its progress.
 */
export function RemoveDeckDialog({
  deck,
  onClose,
  onRemoved,
  onHideInstead,
}: RemoveDeckDialogProps) {
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setRemoving(false)
    setError('')
  }, [deck])

  const remove = async () => {
    if (!deck) {
      return
    }
    setRemoving(true)
    setError('')
    try {
      await store.removeDeck(deck.id)
      onRemoved(deck)
    } catch (cause) {
      setError(plainErrorMessage(cause))
      setRemoving(false)
    }
  }

  return (
    <Modal open={deck !== null} onClose={onClose} title={deck ? `Remove ${deck.name}?` : ''}>
      {deck && (
        <>
          <Lead>
            You are about to remove <b>{deck.name}</b> and all your progress on its{' '}
            {formatItems(deck.total, deck.unit)}. This can’t be undone.
          </Lead>
          <Notice tone="muted" icon={<IconHidden />}>
            Just want it out of the way? Hide it instead. Hidden decks keep every word and every
            review date.
          </Notice>
          {error && (
            <Notice tone="warn" live>
              {error}
            </Notice>
          )}
          <ModalFooter>
            <Button variant="quiet" onClick={onClose}>
              Cancel
            </Button>
            <Buttons>
              <Button
                variant="secondary"
                icon={<IconHidden size={18} />}
                onClick={() => onHideInstead(deck)}
              >
                Hide instead
              </Button>
              <Button
                variant="primary"
                icon={<IconDelete size={18} />}
                disabled={removing}
                onClick={() => void remove()}
              >
                {removing ? 'Removing…' : 'Remove deck'}
              </Button>
            </Buttons>
          </ModalFooter>
        </>
      )}
    </Modal>
  )
}
