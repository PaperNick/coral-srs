import { useEffect, useRef } from 'react'
import { isShortcut } from '../shortcuts'

function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
  )
}

/**
 * Run `handler` when `shortcut` is pressed anywhere on the page. It ignores held keys,
 * modifier combos and IME composition, and stops the key's default (so Enter on a focused
 * button acts once, not twice). A single typing character (like Undo's Z) is ignored while
 * a text field has focus, so it never fires mid-answer.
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
      if (shortcut.length === 1 && isTextField(event.target)) {
        return
      }
      event.preventDefault()
      handlerRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shortcut, enabled])
}
