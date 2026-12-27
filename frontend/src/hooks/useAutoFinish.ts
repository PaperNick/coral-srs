import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AUTO_FINISH_MS } from '../session'
import { isShortcut, SHORTCUTS } from '../shortcuts'

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta'])

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

const isPageHidden = () => document.hidden
const isNeverHidden = () => false

/** A held key repeats, a modifier alone starts a browser shortcut, and Enter finishes at once. */
function keepsCountdown(event: KeyboardEvent): boolean {
  if (event.repeat) {
    return true
  }
  if (MODIFIER_KEYS.has(event.key)) {
    return true
  }
  return isShortcut(event, SHORTCUTS.next)
}

/**
 * Call `onElapsed` a few seconds after `subject` appears, and say whether that countdown is
 * running. Any click or key (but Enter, which finishes at once) means the person is still looking,
 * so it cancels the countdown for that subject. A hidden tab holds it; it starts over on return.
 */
export function useAutoFinish(subject: object | null, onElapsed: () => void): boolean {
  const [cancelled, setCancelled] = useState<object | null>(null)
  const hidden = useSyncExternalStore(subscribeVisibility, isPageHidden, isNeverHidden)
  const counting = subject !== null && subject !== cancelled && !hidden
  const onElapsedRef = useRef(onElapsed)

  useEffect(() => {
    onElapsedRef.current = onElapsed
  })

  useEffect(() => {
    if (!counting) {
      return
    }
    const id = window.setTimeout(() => onElapsedRef.current(), AUTO_FINISH_MS)
    const cancel = () => setCancelled(subject)
    const onKeyDown = (event: KeyboardEvent) => {
      if (keepsCountdown(event)) {
        return
      }
      cancel()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', cancel)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', cancel)
    }
  }, [counting, subject])

  return counting
}
