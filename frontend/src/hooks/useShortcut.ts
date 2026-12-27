import { createContext, useContext, useEffect, useRef } from 'react'
import { isShortcut } from '../shortcuts'

/**
 * While true, the shortcuts of everything inside stay silent. A paused session wraps its card in
 * this, so a hidden card can't be answered from the keyboard.
 */
export const ShortcutsSuspended = createContext(false)

function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
  )
}

/**
 * Run `handler` when `shortcut` is pressed anywhere on the page. An undefined shortcut stays
 * unbound. It ignores held keys, modifier combos and IME composition, and stops the key's
 * default (so Enter on a focused button acts once, not twice). A single typing character (like
 * Undo's Z) is ignored while a text field has focus, so it never fires mid-answer.
 */
export function useShortcut(
  shortcut: string | undefined,
  handler: () => void,
  enabled = true
): void {
  const suspended = useContext(ShortcutsSuspended)
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!enabled || !shortcut || suspended) {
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
  }, [shortcut, enabled, suspended])
}
