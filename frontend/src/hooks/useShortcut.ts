import { useEffect, useRef } from 'react'
import { isShortcut } from '../shortcuts'

/**
 * Run `handler` when `shortcut` is pressed anywhere on the page. It ignores held keys,
 * modifier combos and IME composition, and stops the key's default (so Enter on a focused
 * button acts once, not twice).
 */
export function useShortcut(shortcut: string, handler: () => void, enabled = true): void {
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!enabled) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const modified = event.ctrlKey || event.metaKey || event.altKey
      if (event.repeat || event.isComposing || modified || !isShortcut(event, shortcut)) {
        return
      }
      event.preventDefault()
      handlerRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shortcut, enabled])
}
