import { useEffect, useRef, useState } from 'react'
import type { DatasetSummary, DeckUpdateSummary } from '@shared/types'
import { checkForUpdate, updateRequest } from '../../decks/updateDeck'
import type { DroppedChoice, UpdateCheck } from '../../decks/updateDeck'
import { DeckLinkError } from '../../decks/loadDeck'
import { plainErrorMessage } from '../../errors'
import { store } from '../../store'

export type UpdatePhase =
  | { kind: 'checking' }
  | { kind: 'failed'; error: DeckLinkError }
  | { kind: 'found'; check: UpdateCheck }
  | { kind: 'done'; summary: DeckUpdateSummary; dropped: DroppedChoice }

/**
 * Check a deck's link for a newer copy as soon as the dialog opens, then apply it on request.
 * `onChecked` hears what the check found; `onApplied` fires once the deck has changed.
 */
export function useUpdateDeck(
  deck: DatasetSummary | null,
  onChecked: (deckId: string, available: boolean, version?: number) => void,
  onApplied: () => void
) {
  const [phase, setPhase] = useState<UpdatePhase>({ kind: 'checking' })
  const [dropped, setDropped] = useState<DroppedChoice>('keep')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  // Each check gets a run id so an answer for a deck that was closed or replaced is ignored.
  const latest = useRef(0)

  const run = (target: DatasetSummary) => {
    const id = ++latest.current
    setPhase({ kind: 'checking' })
    setDropped('keep')
    setSaving(false)
    setSaveError('')
    checkForUpdate(target).then(
      check => {
        if (id === latest.current) {
          setPhase({ kind: 'found', check })
          onChecked(target.id, check.summary.available, check.summary.toVersion)
        }
      },
      (error: unknown) => {
        if (id === latest.current) {
          setPhase({
            kind: 'failed',
            error:
              error instanceof DeckLinkError
                ? error
                : new DeckLinkError('unreachable', plainErrorMessage(error)),
          })
        }
      }
    )
  }

  useEffect(() => {
    if (!deck) {
      latest.current += 1
      return
    }
    run(deck)
    // A new check starts only when a different deck is opened.
    return () => {
      latest.current += 1
    }
  }, [deck?.id])

  const apply = async () => {
    if (!deck || phase.kind !== 'found' || saving) {
      return
    }
    const runId = latest.current
    const deckId = deck.id
    setSaving(true)
    setSaveError('')
    try {
      const { summary } = await store.updateDeck(
        deckId,
        updateRequest(phase.check.loaded, { dropped })
      )
      onChecked(deckId, false)
      onApplied()
      if (runId === latest.current) {
        setPhase({ kind: 'done', summary, dropped })
      }
    } catch (error) {
      if (runId === latest.current) {
        setSaveError(plainErrorMessage(error))
      }
    } finally {
      if (runId === latest.current) {
        setSaving(false)
      }
    }
  }

  return { phase, dropped, setDropped, saving, saveError, apply, retry: () => deck && run(deck) }
}
