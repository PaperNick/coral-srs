import { useCallback, useEffect, useRef, useState } from 'react'
import { store } from '../store'
import type { LessonStep } from '@shared/types'

/**
 * @property finished - Set once the lesson has finished, so leaving the screen does not save again.
 * @property showStep - Shows the step at `index`, revealing the answer if `revealed` is true.
 */
interface KnownItemsOptions {
  dataset: string
  queue: LessonStep[]
  index: number
  revealed: boolean
  finished: { current: boolean }
  showStep: (index: number, revealed: boolean) => void
}

/**
 * @property notice - The card to show in the Undo notice, when it is visible.
 * @property canUndo - Whether the last "I know this" can be taken back.
 * @property skip - Send the card on screen straight to the reef, skipping all its steps.
 * @property undo - Put the last skipped card back on screen.
 * @property dismissNotice - Hide the notice; the keyboard shortcut still works until the next card.
 * @property clearUndo - Hide the notice and drop the Undo snapshot when moving to the next card.
 * @property reset - Clear known cards, notice and Undo when a lesson starts.
 * @property save - Save known cards when leaving a lesson early.
 * @property split - Split lesson item ids into the ones taught and the ones already known.
 */
export interface KnownItems {
  notice: LessonStep | null
  canUndo: boolean
  skip: () => void
  undo: () => void
  dismissNotice: () => void
  clearUndo: () => void
  reset: () => void
  save: () => Promise<void>
  split: (itemIds: number[]) => { taught: number[]; known: number[] }
}

interface Skipped {
  step: LessonStep
  index: number
  revealed: boolean
}

/**
 * Tracks the items a learner already knows in a lesson. They are held until the lesson ends so
 * Undo can take one back, and saved on their own when the learner leaves early.
 */
export function useKnownItems({
  dataset,
  queue,
  index,
  revealed,
  finished,
  showStep,
}: KnownItemsOptions): KnownItems {
  const knownRef = useRef(new Set<number>())
  const [skipped, setSkipped] = useState<Skipped | null>(null)
  const [noticeShown, setNoticeShown] = useState(false)

  const save = useCallback(async () => {
    if (finished.current || knownRef.current.size === 0) {
      return
    }
    const known = [...knownRef.current]
    knownRef.current.clear()
    await store.completeLesson(dataset, [], known).catch(() => null)
  }, [dataset, finished])

  useEffect(() => {
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      void save()
    }
  }, [save])

  const skip = useCallback(() => {
    const step = queue[index]
    if (!step) {
      return
    }
    knownRef.current.add(step.id)
    setSkipped({ step, index, revealed })
    setNoticeShown(true)
    const after = queue.findIndex((entry, position) => position > index && entry.id !== step.id)
    showStep(after === -1 ? queue.length : after, false)
  }, [queue, index, revealed, showStep])

  const undo = useCallback(() => {
    if (!skipped) {
      return
    }
    knownRef.current.delete(skipped.step.id)
    showStep(skipped.index, skipped.revealed)
    setSkipped(null)
    setNoticeShown(false)
  }, [skipped, showStep])

  const dismissNotice = useCallback(() => setNoticeShown(false), [])

  const clearUndo = useCallback(() => {
    setSkipped(null)
    setNoticeShown(false)
  }, [])

  const reset = useCallback(() => {
    knownRef.current = new Set()
    setSkipped(null)
    setNoticeShown(false)
  }, [])

  const split = useCallback((itemIds: number[]) => {
    const knownSet = knownRef.current
    return {
      taught: itemIds.filter(id => !knownSet.has(id)),
      known: [...knownSet],
    }
  }, [])

  return {
    notice: noticeShown ? (skipped?.step ?? null) : null,
    canUndo: skipped !== null,
    skip,
    undo,
    dismissNotice,
    clearUndo,
    reset,
    save,
    split,
  }
}
